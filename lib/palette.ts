/** Category colours, in rank order (biggest slice first). Every colour keeps white text at 4.5:1 or better. */
export const SLICE_COLORS = ['#c2410c', '#1c64f2', '#a16207', '#be185d', '#0f766e', '#7c3aed', '#15803d', '#4b5563'];
export const sliceColor = (i: number) => SLICE_COLORS[i % SLICE_COLORS.length];
