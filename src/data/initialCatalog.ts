export interface SeedCategory {
  id: string;
  nombre: string;
  slug: string;
  descripcion: string;
  imagenUrl: string;
  orden: number;
}

export interface SeedProduct {
  id: string;
  nombre: string;
  categoriaId: string;
  categoriaNombre: string;
  calibre: string;
  medida: string;
  medidasDisponibles: string[];
  unidad: string;
  imagenUrl: string;
  descripcion: string;
}

export const INITIAL_CATEGORIES: SeedCategory[] = [
  {
    id: 'cat-laminas',
    nombre: 'Láminas y Techumbre',
    slug: 'laminas-techumbre',
    descripcion: 'Lámina galvanizada calibre 26, calibre 32 y galvateja roja calibre 26 en todas sus medidas.',
    imagenUrl: '/assets/brand/cat-laminas.png',
    orden: 1,
  },
  {
    id: 'cat-tubulares',
    nombre: 'Perfiles y Tubulares',
    slug: 'perfiles-tubulares',
    descripcion: 'Tubulares verde galvanizado, café y rojo en calibres 18, 20 y 22.',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    orden: 2,
  },
  {
    id: 'cat-tubos-cerca',
    nombre: 'Tubos para Cerca',
    slug: 'tubos-cerca',
    descripcion: 'Tubos galvanizados para cerca calibre 22 en 1 1/2" y 2".',
    imagenUrl: '/assets/brand/cat-tubos-cerca.png',
    orden: 3,
  },
  {
    id: 'cat-malla',
    nombre: 'Malla Ciclón',
    slug: 'malla-ciclon',
    descripcion: 'Malla ciclón calibres 11 y 13 en alturas de 1.50, 1.75 y 2.00 metros.',
    imagenUrl: '/assets/brand/cat-malla.png',
    orden: 4,
  },
  {
    id: 'cat-pijas',
    nombre: 'Pijas y Accesorios',
    slug: 'pijas-accesorios',
    descripcion: 'Pijas punta de broca de 1", 1 1/4", 1 1/2", 2", 2 1/2" y 3".',
    imagenUrl: '/assets/brand/cat-pijas.png',
    orden: 5,
  },
  {
    id: 'cat-soldadura',
    nombre: 'Soldadura Lincoln',
    slug: 'soldadura-lincoln',
    descripcion: 'Soldadura Lincoln 6013 en diámetros de 1/8" y 3/32".',
    imagenUrl: '/assets/brand/cat-soldadura.png',
    orden: 6,
  },
];

const LAMINA_MEDIDAS = [
  '1.83 m',
  '2.44 m',
  '3.05 m',
  '3.66 m',
  '4.27 m',
  '4.88 m',
  '5.50 m',
  '6.10 m',
  '7.32 m',
];

const GALVATEJA_MEDIDAS = [
  '1.22 m',
  '1.83 m',
  '2.44 m',
  '3.05 m',
  '3.66 m',
  '4.27 m',
  '4.88 m',
  '5.50 m',
];

function measureSlug(medida: string): string {
  return medida
    .toLowerCase()
    .replace(/\s*m$/i, '')
    .replace(/[^a-z0-9]/g, '');
}

const LAMINA_26_VARIANTS: SeedProduct[] = LAMINA_MEDIDAS.map((medida) => ({
  id: `prod-lamina-galv-26-${measureSlug(medida)}`,
  nombre: `Lámina galvanizada calibre 26 — ${medida}`,
  categoriaId: 'cat-laminas',
  categoriaNombre: 'Láminas y Techumbre',
  calibre: 'Cal. 26',
  medida,
  medidasDisponibles: [medida],
  unidad: 'Pieza',
  imagenUrl: '/assets/brand/cat-laminas.png',
  descripcion: `Lámina galvanizada calibre 26, largo ${medida}.`,
}));

const LAMINA_32_VARIANTS: SeedProduct[] = LAMINA_MEDIDAS.map((medida) => ({
  id: `prod-lamina-galv-32-${measureSlug(medida)}`,
  nombre: `Lámina galvanizada calibre 32 — ${medida}`,
  categoriaId: 'cat-laminas',
  categoriaNombre: 'Láminas y Techumbre',
  calibre: 'Cal. 32',
  medida,
  medidasDisponibles: [medida],
  unidad: 'Pieza',
  imagenUrl: '/assets/brand/cat-laminas.png',
  descripcion: `Lámina galvanizada calibre 32, largo ${medida}.`,
}));

const GALVATEJA_26_VARIANTS: SeedProduct[] = GALVATEJA_MEDIDAS.map((medida) => ({
  id: `prod-galvateja-roja-26-${measureSlug(medida)}`,
  nombre: `Galvateja roja calibre 26 — ${medida}`,
  categoriaId: 'cat-laminas',
  categoriaNombre: 'Láminas y Techumbre',
  calibre: 'Cal. 26',
  medida,
  medidasDisponibles: [medida],
  unidad: 'Pieza',
  imagenUrl: '/assets/brand/cat-laminas.png',
  descripcion: `Galvateja roja calibre 26, largo ${medida}.`,
}));

export const INITIAL_PRODUCTS: SeedProduct[] = [
  // LÁMINAS GALVANIZADAS CAL. 26 (9 variantes)
  ...LAMINA_26_VARIANTS,

  // LÁMINAS GALVANIZADAS CAL. 32 (9 variantes)
  ...LAMINA_32_VARIANTS,

  // GALVATEJA ROJA CAL. 26 (8 variantes)
  ...GALVATEJA_26_VARIANTS,

  // TUBOS PARA CERCA (2 variantes)
  {
    id: 'prod-tubo-cerca-2',
    nombre: 'Tubo para cerca galvanizado 2" calibre 22',
    categoriaId: 'cat-tubos-cerca',
    categoriaNombre: 'Tubos para Cerca',
    calibre: 'Cal. 22',
    medida: '2"',
    medidasDisponibles: ['2"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubos-cerca.png',
    descripcion: 'Tubo para cerca galvanizado de 2 pulgadas, calibre 22.',
  },
  {
    id: 'prod-tubo-cerca-1-5',
    nombre: 'Tubo para cerca galvanizado 1 1/2" calibre 22',
    categoriaId: 'cat-tubos-cerca',
    categoriaNombre: 'Tubos para Cerca',
    calibre: 'Cal. 22',
    medida: '1 1/2"',
    medidasDisponibles: ['1 1/2"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubos-cerca.png',
    descripcion: 'Tubo para cerca galvanizado de 1 1/2 pulgadas, calibre 22.',
  },

  // TUBULARES (10 variantes)
  {
    id: 'prod-tubular-verde-20-2x1',
    nombre: 'Tubular verde galvanizado calibre 20 de 2 x 1',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 20',
    medida: '2" x 1"',
    medidasDisponibles: ['2" x 1"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular verde galvanizado, calibre 20, medida 2 x 1 pulgadas.',
  },
  {
    id: 'prod-tubular-verde-22-3x15',
    nombre: 'Tubular verde galvanizado calibre 22 de 3 x 1 1/2',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 22',
    medida: '3" x 1 1/2"',
    medidasDisponibles: ['3" x 1 1/2"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular verde galvanizado, calibre 22, medida 3 x 1 1/2 pulgadas.',
  },
  {
    id: 'prod-tubular-cafe-20-2x1',
    nombre: 'Tubular café calibre 20 de 2 x 1',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 20',
    medida: '2" x 1"',
    medidasDisponibles: ['2" x 1"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular café, calibre 20, medida 2 x 1 pulgadas.',
  },
  {
    id: 'prod-tubular-cafe-20-3x15',
    nombre: 'Tubular café calibre 20 de 3 x 1 1/2',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 20',
    medida: '3" x 1 1/2"',
    medidasDisponibles: ['3" x 1 1/2"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular café, calibre 20, medida 3 x 1 1/2 pulgadas.',
  },
  {
    id: 'prod-tubular-rojo-18-2x1',
    nombre: 'Tubular rojo calibre 18 de 2 x 1',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 18',
    medida: '2" x 1"',
    medidasDisponibles: ['2" x 1"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular rojo, calibre 18, medida 2 x 1 pulgadas.',
  },
  {
    id: 'prod-tubular-rojo-18-1x1',
    nombre: 'Tubular rojo calibre 18 de 1 x 1',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 18',
    medida: '1" x 1"',
    medidasDisponibles: ['1" x 1"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular rojo, calibre 18, medida 1 x 1 pulgadas.',
  },
  {
    id: 'prod-tubular-rojo-18-125x125',
    nombre: 'Tubular rojo calibre 18 de 1 1/4 x 1 1/4',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 18',
    medida: '1 1/4" x 1 1/4"',
    medidasDisponibles: ['1 1/4" x 1 1/4"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular rojo, calibre 18, medida 1 1/4 x 1 1/4 pulgadas.',
  },
  {
    id: 'prod-tubular-rojo-18-15x15',
    nombre: 'Tubular rojo calibre 18 de 1 1/2 x 1 1/2',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 18',
    medida: '1 1/2" x 1 1/2"',
    medidasDisponibles: ['1 1/2" x 1 1/2"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular rojo, calibre 18, medida 1 1/2 x 1 1/2 pulgadas.',
  },
  {
    id: 'prod-tubular-rojo-18-2x2',
    nombre: 'Tubular rojo calibre 18 de 2 x 2',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 18',
    medida: '2" x 2"',
    medidasDisponibles: ['2" x 2"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular rojo, calibre 18, medida 2 x 2 pulgadas.',
  },
  {
    id: 'prod-tubular-rojo-18-3x15',
    nombre: 'Tubular rojo calibre 18 de 3 x 1 1/2',
    categoriaId: 'cat-tubulares',
    categoriaNombre: 'Perfiles y Tubulares',
    calibre: 'Cal. 18',
    medida: '3" x 1 1/2"',
    medidasDisponibles: ['3" x 1 1/2"'],
    unidad: 'Pieza',
    imagenUrl: '/assets/brand/cat-tubulares.png',
    descripcion: 'Tubular rojo, calibre 18, medida 3 x 1 1/2 pulgadas.',
  },

  // MALLA CICLÓN (6 variantes)
  {
    id: 'prod-malla-11-150',
    nombre: 'Malla ciclón calibre 11 — Altura 1.50 m',
    categoriaId: 'cat-malla',
    categoriaNombre: 'Malla Ciclón',
    calibre: 'Cal. 11',
    medida: '1.50 m',
    medidasDisponibles: ['1.50 m'],
    unidad: 'Rollo / Metro',
    imagenUrl: '/assets/brand/cat-malla.png',
    descripcion: 'Malla ciclón calibre 11, altura 1.50 metros.',
  },
  {
    id: 'prod-malla-11-175',
    nombre: 'Malla ciclón calibre 11 — Altura 1.75 m',
    categoriaId: 'cat-malla',
    categoriaNombre: 'Malla Ciclón',
    calibre: 'Cal. 11',
    medida: '1.75 m',
    medidasDisponibles: ['1.75 m'],
    unidad: 'Rollo / Metro',
    imagenUrl: '/assets/brand/cat-malla.png',
    descripcion: 'Malla ciclón calibre 11, altura 1.75 metros.',
  },
  {
    id: 'prod-malla-11-200',
    nombre: 'Malla ciclón calibre 11 — Altura 2.00 m',
    categoriaId: 'cat-malla',
    categoriaNombre: 'Malla Ciclón',
    calibre: 'Cal. 11',
    medida: '2.00 m',
    medidasDisponibles: ['2.00 m'],
    unidad: 'Rollo / Metro',
    imagenUrl: '/assets/brand/cat-malla.png',
    descripcion: 'Malla ciclón calibre 11, altura 2.00 metros.',
  },
  {
    id: 'prod-malla-13-150',
    nombre: 'Malla ciclón calibre 13 — Altura 1.50 m',
    categoriaId: 'cat-malla',
    categoriaNombre: 'Malla Ciclón',
    calibre: 'Cal. 13',
    medida: '1.50 m',
    medidasDisponibles: ['1.50 m'],
    unidad: 'Rollo / Metro',
    imagenUrl: '/assets/brand/cat-malla.png',
    descripcion: 'Malla ciclón calibre 13, altura 1.50 metros.',
  },
  {
    id: 'prod-malla-13-175',
    nombre: 'Malla ciclón calibre 13 — Altura 1.75 m',
    categoriaId: 'cat-malla',
    categoriaNombre: 'Malla Ciclón',
    calibre: 'Cal. 13',
    medida: '1.75 m',
    medidasDisponibles: ['1.75 m'],
    unidad: 'Rollo / Metro',
    imagenUrl: '/assets/brand/cat-malla.png',
    descripcion: 'Malla ciclón calibre 13, altura 1.75 metros.',
  },
  {
    id: 'prod-malla-13-200',
    nombre: 'Malla ciclón calibre 13 — Altura 2.00 m',
    categoriaId: 'cat-malla',
    categoriaNombre: 'Malla Ciclón',
    calibre: 'Cal. 13',
    medida: '2.00 m',
    medidasDisponibles: ['2.00 m'],
    unidad: 'Rollo / Metro',
    imagenUrl: '/assets/brand/cat-malla.png',
    descripcion: 'Malla ciclón calibre 13, altura 2.00 metros.',
  },

  // PIJAS PUNTA DE BROCA (6 variantes)
  {
    id: 'prod-pija-1',
    nombre: 'Pija punta de broca 1 pulgada',
    categoriaId: 'cat-pijas',
    categoriaNombre: 'Pijas y Accesorios',
    calibre: 'Punta de broca',
    medida: '1"',
    medidasDisponibles: ['1"'],
    unidad: 'Pieza / Caja',
    imagenUrl: '/assets/brand/cat-pijas.png',
    descripcion: 'Pija para lámina con accesorios punta de broca de 1 pulgada.',
  },
  {
    id: 'prod-pija-1-25',
    nombre: 'Pija punta de broca 1 1/4 pulgadas',
    categoriaId: 'cat-pijas',
    categoriaNombre: 'Pijas y Accesorios',
    calibre: 'Punta de broca',
    medida: '1 1/4"',
    medidasDisponibles: ['1 1/4"'],
    unidad: 'Pieza / Caja',
    imagenUrl: '/assets/brand/cat-pijas.png',
    descripcion: 'Pija para lámina con accesorios punta de broca de 1 1/4 pulgadas.',
  },
  {
    id: 'prod-pija-1-5',
    nombre: 'Pija punta de broca 1 1/2 pulgadas',
    categoriaId: 'cat-pijas',
    categoriaNombre: 'Pijas y Accesorios',
    calibre: 'Punta de broca',
    medida: '1 1/2"',
    medidasDisponibles: ['1 1/2"'],
    unidad: 'Pieza / Caja',
    imagenUrl: '/assets/brand/cat-pijas.png',
    descripcion: 'Pija para lámina con accesorios punta de broca de 1 1/2 pulgadas.',
  },
  {
    id: 'prod-pija-2',
    nombre: 'Pija punta de broca 2 pulgadas',
    categoriaId: 'cat-pijas',
    categoriaNombre: 'Pijas y Accesorios',
    calibre: 'Punta de broca',
    medida: '2"',
    medidasDisponibles: ['2"'],
    unidad: 'Pieza / Caja',
    imagenUrl: '/assets/brand/cat-pijas.png',
    descripcion: 'Pija para lámina con accesorios punta de broca de 2 pulgadas.',
  },
  {
    id: 'prod-pija-2-5',
    nombre: 'Pija punta de broca 2 1/2 pulgadas',
    categoriaId: 'cat-pijas',
    categoriaNombre: 'Pijas y Accesorios',
    calibre: 'Punta de broca',
    medida: '2 1/2"',
    medidasDisponibles: ['2 1/2"'],
    unidad: 'Pieza / Caja',
    imagenUrl: '/assets/brand/cat-pijas.png',
    descripcion: 'Pija para lámina con accesorios punta de broca de 2 1/2 pulgadas.',
  },
  {
    id: 'prod-pija-3',
    nombre: 'Pija punta de broca 3 pulgadas',
    categoriaId: 'cat-pijas',
    categoriaNombre: 'Pijas y Accesorios',
    calibre: 'Punta de broca',
    medida: '3"',
    medidasDisponibles: ['3"'],
    unidad: 'Pieza / Caja',
    imagenUrl: '/assets/brand/cat-pijas.png',
    descripcion: 'Pija para lámina con accesorios punta de broca de 3 pulgadas.',
  },

  // SOLDADURA LINCOLN 6013 (2 variantes)
  {
    id: 'prod-soldadura-6013-1-8',
    nombre: 'Soldadura Lincoln 6013 de 1/8 de pulgada',
    categoriaId: 'cat-soldadura',
    categoriaNombre: 'Soldadura Lincoln',
    calibre: '6013',
    medida: '1/8"',
    medidasDisponibles: ['1/8"'],
    unidad: 'Kg / Caja',
    imagenUrl: '/assets/brand/cat-soldadura.png',
    descripcion: 'Soldadura Lincoln 6013 de 1/8 de pulgada.',
  },
  {
    id: 'prod-soldadura-6013-3-32',
    nombre: 'Soldadura Lincoln 6013 de 3/32 de pulgada',
    categoriaId: 'cat-soldadura',
    categoriaNombre: 'Soldadura Lincoln',
    calibre: '6013',
    medida: '3/32"',
    medidasDisponibles: ['3/32"'],
    unidad: 'Kg / Caja',
    imagenUrl: '/assets/brand/cat-soldadura.png',
    descripcion: 'Soldadura Lincoln 6013 de 3/32 de pulgada.',
  },
];

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function buildProductVariantSignature(product: {
  categoriaId: string;
  nombre: string;
  calibre: string;
  medida: string;
}): string {
  const cat = stripDiacritics(product.categoriaId || '');
  const cal = stripDiacritics(product.calibre || '').replace(/[^a-z0-9]/g, '');
  let med = stripDiacritics(product.medida || '').replace(/[^a-z0-9./]/g, '');
  const meterMatch = med.match(/^(\d+(?:\.\d+)?)m$/);
  if (meterMatch) {
    med = `${Number.parseFloat(meterMatch[1]).toFixed(2)}m`;
  }
  const rawName = stripDiacritics(product.nombre || '');

  // Group legacy & new names into a canonical family key for deduplication
  let family = rawName
    .replace(/—.*$/, '')
    .replace(/\(.*?\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (rawName.includes('lamina galvanizada')) family = 'lamina-galvanizada';
  else if (rawName.includes('galvateja roja')) family = 'galvateja-roja';
  else if (rawName.includes('tubo') && rawName.includes('cerca')) family = 'tubo-cerca';
  else if (rawName.includes('malla ciclon')) family = 'malla-ciclon';
  else if (rawName.includes('pija')) family = 'pija-punta-broca';
  else if (rawName.includes('soldadura lincoln')) family = 'soldadura-lincoln';
  else if (rawName.includes('tubular')) {
    const color = rawName.includes('verde')
      ? 'verde'
      : rawName.includes('cafe')
      ? 'cafe'
      : rawName.includes('rojo')
      ? 'rojo'
      : 'otro';
    family = `tubular-${color}`;
  }

  return `${cat}::${family}::${cal}::${med}`;
}

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterAndRankProducts<
  T extends {
    nombre: string;
    categoriaNombre: string;
    calibre: string;
    medida: string;
    descripcion?: string;
  },
>(items: T[], rawQuery: string): T[] {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) return items;

  const tokens = normQuery.split(' ').filter(Boolean);
  const scored: { item: T; rank: number }[] = [];

  for (const item of items) {
    const normName = normalizeSearchText(item.nombre);
    const normDesc = normalizeSearchText(item.descripcion || '');
    const normCal = normalizeSearchText(item.calibre);
    const normMed = normalizeSearchText(item.medida);
    const normCat = normalizeSearchText(item.categoriaNombre);

    const primaryText = `${normName} ${normCal} ${normMed}`;
    const fullText = `${primaryText} ${normCat} ${normDesc}`;

    const splitWords = (txt: string) => txt.split(/[\s\-—/×x",()]+/).filter(Boolean);
    const nameWords = splitWords(normName);
    const primaryWords = splitWords(primaryText);
    const allWords = splitWords(fullText);

    const matchesPrimaryPrefix = tokens.every((tok) =>
      primaryWords.some((w) => w.startsWith(tok))
    );
    const matchesAnyPrefix = tokens.every((tok) => allWords.some((w) => w.startsWith(tok)));
    const matchesSubstring = tokens.every((tok) => primaryText.includes(tok));

    if (!matchesAnyPrefix && !matchesSubstring) continue;

    let rank = 4;
    if (normName.startsWith(normQuery)) {
      rank = 0;
    } else if (tokens.every((tok) => nameWords.some((w) => w.startsWith(tok)))) {
      rank = 1;
    } else if (matchesPrimaryPrefix) {
      rank = 2;
    } else if (matchesAnyPrefix) {
      rank = 3;
    }

    scored.push({ item, rank });
  }

  scored.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.item.nombre.localeCompare(b.item.nombre, 'es');
  });

  return scored.map((s) => s.item);
}

