import { z } from "zod";

export const IdeaBody = z.object({
  title: z.string().trim().min(1).max(140),
  forId: z.string().min(1),
  price: z.number().min(0).max(100000).nullable(),
  link: z.string().trim().max(1000).refine((v) => v === "" || /^https?:\/\//i.test(v), "Lien invalide"),
  note: z.string().trim().max(1000),
});
