// The filled-shape library: shapes.js plus shapes-extra.js merged under one import (ids never clash).
import { SOLIDS as BASE, SOLID_CATS as BASE_CATS } from './shapes.js';
import { EXTRA_SOLIDS, EXTRA_SOLID_CATS } from './shapes-extra.js';
export const SOLIDS = { ...BASE, ...EXTRA_SOLIDS };
export const SOLID_CATS = { ...BASE_CATS, ...EXTRA_SOLID_CATS };
