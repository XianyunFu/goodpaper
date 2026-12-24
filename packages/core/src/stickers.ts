export interface StickerAsset {
  id: string;
  name: string;
  category: string;
  src: string;
  license: string;
}

export interface StickerPack {
  id: string;
  name: string;
  license: string;
  items: StickerAsset[];
}

export function parseStickerPack(raw: string): StickerPack {
  const parsed = JSON.parse(raw) as StickerPack;
  if (!parsed?.items?.length) throw new Error("素材包是空的");
  return parsed;
}
