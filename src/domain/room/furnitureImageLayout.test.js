import test from 'node:test';
import assert from 'node:assert/strict';
import { getProductById } from '../shop/productCatalog.js';
import { normalizeFurnitureState } from '../furniture/furnitureInventory.js';
import { getFurnitureImageLayout, getFurnitureVisualStyle, PREVIEW_FURNITURE_VISUAL_LIFT_Y } from './furnitureImageLayout.js';
import { gridToScreen } from './roomGrid.js';

const layoutFor = (product, gridX, gridY) => getFurnitureImageLayout({ product, gridX, gridY, orientation: 'default' });

test('poco_rug_001 final layout excludes the preview lift and retains IMAGE ALIGN values', () => {
  const product = getProductById('poco_rug_001');
  const preview = layoutFor(product, 3, 5);
  const placed = layoutFor(product, 3, 5);

  assert.deepEqual(placed, preview);
  assert.deepEqual(placed.imageAnchor, { x: 0.5, y: 1 });
  assert.deepEqual(product.placementAnchor, { x: 0.5, y: 0.95 });
  assert.deepEqual(product.imageOffset, { x: 7, y: 5.2 });
  assert.deepEqual({ width: placed.footprint.gridWidth, depth: placed.footprint.gridHeight }, { width: 3, depth: 4 });
  assert.equal(placed.imageStyle, undefined);
  assert.equal(getFurnitureVisualStyle(), undefined);
  assert.deepEqual(getFurnitureVisualStyle(PREVIEW_FURNITURE_VISUAL_LIFT_Y), { transform: 'translateY(-45px)' });
  const logicalAnchor = gridToScreen(3 + 3 * 0.5, 5 + 4 * 0.95);
  const withoutOffset = layoutFor({ ...product, imageOffset: { x: 0, y: 0 } }, 3, 5);
  assert.deepEqual(withoutOffset.screenAnchor, logicalAnchor);
  assert.deepEqual(withoutOffset.footprint, placed.footprint);
  assert.ok(Math.abs(placed.screenAnchor.x - logicalAnchor.x - 7) < 0.000001);
  assert.ok(Math.abs(placed.screenAnchor.y - logicalAnchor.y - 5.2) < 0.000001);
});

test('moved, restored, and multi-cell furniture retain the same image layout', () => {
  const rug = getProductById('poco_rug_001');
  assert.deepEqual(layoutFor(rug, 6, 2), layoutFor(rug, 6, 2));

  const restored = normalizeFurnitureState({
    ownedFurniture: [{ furnitureId: 'poco_rug_001', quantity: 1 }],
    placedFurniture: [{ instanceId: 'rug', furnitureId: 'poco_rug_001', gridX: 6, gridY: 2, orientation: 'default' }],
  }).placedFurniture[0];
  assert.deepEqual(
    getFurnitureImageLayout({ product: rug, ...restored }),
    layoutFor(rug, 6, 2),
  );

  const sofa = getProductById('poco_sofa_001');
  assert.deepEqual(layoutFor(sofa, 3, 5), layoutFor(sofa, 3, 5));
});
