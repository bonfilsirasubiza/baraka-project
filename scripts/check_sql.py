"""PREPAREs every static SQL statement found in the Java sources against a migrated database,
and checks the managed-resource column lists. Usage: python scripts/check_sql.py [DB_URL]"""
import pathlib, re, sys, uuid
import psycopg

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = sys.argv[1] if len(sys.argv) > 1 else "postgresql://postgres:postgres@localhost:5432/postgres"
TOKEN = re.compile(r'"(?:\\.|[^"\\])*"|//[^\n]*|/\*.*?\*/|[A-Za-z_][\w.]*(?:\(\))?|\S', re.S)
SQL = re.compile(r"^\s*(SELECT|INSERT|UPDATE|DELETE|FROM)\s")

def literal(t): return t[1:-1].replace('\\"', '"').replace("\\\\", "\\")

def statements(source):
    tokens = [t for t in TOKEN.findall(source) if not t.startswith(("//", "/*"))]
    constants, i = {}, 0
    while i < len(tokens):
        if not (tokens[i].startswith('"') or tokens[i] in constants): i += 1; continue
        name = tokens[i - 2] if i >= 2 and tokens[i - 1] == "=" else None
        text, dynamic = "", False
        while True:
            t = tokens[i]
            if t.startswith('"'): text += literal(t)
            elif t in constants: text += constants[t]
            else: dynamic = True
            if i + 2 < len(tokens) and tokens[i + 1] == "+": i += 2
            else: break
        if name and re.fullmatch(r"[A-Z_]+|live", name): constants[name] = text
        if SQL.match(text) and " " in text.strip()[6:] and not dynamic: yield text
        i += 1

def main():
    name = "baraka_sql_" + uuid.uuid4().hex[:8]
    with psycopg.connect(BASE, autocommit=True) as c: c.execute(f'CREATE DATABASE "{name}"')
    bad, total = [], 0
    try:
        with psycopg.connect(BASE.rsplit("/", 1)[0] + "/" + name, autocommit=True) as db:
            for f in sorted((ROOT / "database/migrations").glob("V*.sql"), key=lambda p: int(p.name[1:].split("__")[0])):
                db.execute(f.read_text())
            db.execute((ROOT / "database/seed-data/R__demo_seed.sql").read_text())
            for f in (ROOT / "backend/src/main/java").rglob("*.java"):
                found_sql = list(statements(f.read_text()))
                froms = [x for x in found_sql if x.lstrip().startswith("FROM")]
                for sql in found_sql:
                    if sql in froms or sql.strip() == "SELECT *" or sql.rstrip().endswith(("(", "=", ",")):
                        continue  # fragments completed at runtime
                    total += 1
                    error = None
                    # a SELECT list used with Db.page is completed by a FROM fragment from the same file
                    for candidate in [sql] + [sql + " " + x for x in froms]:
                        parts = candidate.split("?")
                        prepared = parts[0] + "".join(f"${n}{p}" for n, p in enumerate(parts[1:], 1))
                        try:
                            db.execute(f"PREPARE q AS {prepared}"); db.execute("DEALLOCATE q"); error = None
                            break
                        except psycopg.Error as e:
                            error = error or str(e).splitlines()[0]
                    if error: bad.append((f.name, error, sql[:200]))
            resources = (ROOT / "backend/src/main/java/rw/baraka/admin/Resource.java").read_text()
            found = re.findall(r'(?<!\.)of\("(\w+)",\s*"([\w,]+)",\s*"([\w,]+)"', resources)
            cols = re.search(r'new Resource\("products", List\.of\(\("([^"]+)"\s*\+\s*"([^"]+)"', resources)
            found.append(("products", cols.group(1) + cols.group(2), "name,sku,barcode"))
            for table, columns, search in found:
                total += 1
                try: db.execute(f"SELECT id,{columns} FROM {table} WHERE " + " OR ".join(f"{s} ILIKE 'x'" for s in search.split(",")))
                except psycopg.Error as e: bad.append(("Resource", str(e).splitlines()[0], table))
    finally:
        with psycopg.connect(BASE, autocommit=True) as c: c.execute(f'DROP DATABASE "{name}" WITH (FORCE)')
    for b in bad: print("FAIL", *b, sep=" | ")
    print(f"{total - len(bad)}/{total} statements valid")
    sys.exit(1 if bad else 0)

if __name__ == "__main__": main()
