import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "./auth";
import { catalogApi } from "../services";
import { errorText } from "./api";

/** Optimistic wishlist toggle with rollback on failure. */
export function useWishlistToggle() {
  const { user } = useAuth();
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ id, on }) => (on ? catalogApi.addWish(id) : catalogApi.removeWish(id)),
    onMutate: async ({ id, on, product }) => {
      await client.cancelQueries({ queryKey: ["/wishlist"] });
      const previous = client.getQueryData(["/wishlist", null]);
      client.setQueryData(["/wishlist", null], (list = []) => (on ? [...list.filter((p) => p.id !== id), product ?? { id }] : list.filter((p) => p.id !== id)));
      return { previous };
    },
    onError: (error, vars, ctx) => {
      if (ctx?.previous !== undefined) client.setQueryData(["/wishlist", null], ctx.previous);
      toast.error(errorText(error));
    },
    onSuccess: (_d, { on }) => toast.success(on ? "Saved to wishlist" : "Removed from wishlist"),
    onSettled: () => client.invalidateQueries({ queryKey: ["/wishlist"] }),
  });
  const wishlist = client.getQueryData(["/wishlist", null]) ?? [];
  return {
    isWished: (id) => wishlist.some((p) => p.id === id),
    toggle: (product) => {
      if (!user) { toast.info("Sign in to save items to your wishlist"); return; }
      mutation.mutate({ id: product.id, on: !wishlist.some((p) => p.id === product.id), product });
    },
  };
}
