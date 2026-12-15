package rw.baraka.admin;

import java.util.List;
import java.util.Map;

/**
 * Whitelist describing one simple managed table. Column names come only from here.
 * A null permission means the operation is not offered. softDelete is "column=value".
 */
public record Resource(String table, List<String> columns, List<String> search, String read, String create,
                       String update, String softDelete) {
    private static Resource of(String table, String columns, String search, String perm, String softDelete) {
        return new Resource(table, List.of(columns.split(",")), List.of(search.split(",")), perm, perm, perm, softDelete);
    }

    public static final Map<String, Resource> ALL = Map.ofEntries(
            Map.entry("products", new Resource("products", List.of(("sku,barcode,name,description,brand_id,category_id,supplier_id,price,"
                    + "discount_price,purchase_cost,condition,warranty_months,min_stock,image_url,specifications,featured,published,active").split(",")),
                    List.of("name", "sku", "barcode"), "PRODUCT_READ", "PRODUCT_CREATE", "PRODUCT_UPDATE", "active=false")),
            Map.entry("categories", of("categories", "name,slug,parent_id,active,sort_order", "name", "PRODUCT_UPDATE", "active=false")),
            Map.entry("brands", of("brands", "name,active", "name", "PRODUCT_UPDATE", "active=false")),
            Map.entry("warehouses", of("warehouses", "name,location,active", "name,location", "STOCK_TRANSFER_APPROVE", "active=false")),
            Map.entry("suppliers", of("suppliers", "name,contact_person,phone,email,address,active", "name,phone", "SUPPLIER_MANAGE", "active=false")),
            Map.entry("purchases", of("purchase_orders", "supplier_id,warehouse_id,product_id,quantity,unit_cost,invoice_ref,paid_amount,status", "invoice_ref,status", "SUPPLIER_MANAGE", "status=CANCELLED")),
            Map.entry("delivery-zones", of("delivery_zones", "name,district,sector,fee,free_over,eta_days,cod_allowed,active", "name,district", "DELIVERY_ASSIGN", "active=false")),
            Map.entry("promotions", of("promotions", "name,code,kind,value,scope,target_id,min_order,max_discount,usage_limit,per_customer_limit,first_order_only,stackable,priority,starts_at,ends_at,active", "name,code", "PROMOTION_MANAGE", "active=false")),
            Map.entry("advertisements", of("advertising_campaigns", "name,headline,message,image_url,product_id,placement,budget,spend,priority,starts_at,ends_at,status", "name,headline", "ADVERTISEMENT_MANAGE", "status=PAUSED")),
            Map.entry("digital-services", of("digital_services", "name,institution,description,price,official_url,active", "name,institution", "CONTENT_MANAGE", "active=false")),
            Map.entry("content", of("cms_content", "slot,title,body,image_url,sort_order,active", "title,slot", "CONTENT_MANAGE", "active=false")),
            Map.entry("warranties", of("warranties", "product_id,order_id,customer_phone,serial_number,starts_on,ends_on", "serial_number,customer_phone", "SUPPORT_HANDLE", null)),
            Map.entry("repairs", of("repair_jobs", "customer_name,customer_phone,device,problem,status,cost,technician_id", "reference,customer_name,customer_phone", "SUPPORT_HANDLE", "status=CANCELLED")),
            Map.entry("expenses", of("expenses", "category,amount,spent_on,reference", "reference,category", "EXPENSE_MANAGE", null)));
}
