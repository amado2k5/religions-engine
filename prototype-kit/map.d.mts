// The types of map.mjs, for the layouts (site/design/map.ts).
export type Mapper = { width: number; height: number; pt(place: { lat: number; lon: number }): [number, number]; geoPath(geometry: unknown, tol?: number): string; graticule(step?: number): string };
export type MapperOpts = { projection?: string; lon0?: number; bounds?: readonly [number, number, number, number]; width?: number };
export function mapper(o: MapperOpts): Mapper;
export function landPath(file: string | URL, m: Mapper, tol?: number): string;
