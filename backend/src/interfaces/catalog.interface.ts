export interface CategoryDto {
  slug: string;
  name: string;
  blurb: string;
  tone: "sky" | "rose" | "lilac";
}

export interface ProductDto {
  id: string;
  sku: string;
  name: string;
  category: string;
  /** Integer kobo. Divide by 100 for naira. */
  priceKobo: number;
  currency: "NGN";
  detail: string;
  pharmacistCheck: boolean;
  inStock: boolean;
}
