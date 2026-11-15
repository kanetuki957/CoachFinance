import { getGridFootprint } from '../furniture/furnitureInventory.js';
import { getPlacementAnchor, getPlacementType } from './placementZones.js';
import { getFurnitureScreenAnchor } from './roomGrid.js';
import { resolveFurnitureSize } from './furnitureSizing.js';

// This is a visual-only lift.  It must be applied by both the placement
// preview and a saved furniture item so committing a placement cannot move it.
export const FLOOR_FURNITURE_IMAGE_TRANSLATE_Y = -45;

export const getFurnitureImageLayout = ({ product, gridX, gridY, orientation, imageOffset = product.imageOffset }) => {
  const footprint = getGridFootprint(product, orientation);
  const displaySize = resolveFurnitureSize(product);
  const imageAnchor = product.imageAnchor ?? { x: 0.5, y: 1 };
  const screenAnchor = getFurnitureScreenAnchor({
    gridX,
    gridY,
    gridWidth: footprint.gridWidth,
    gridHeight: footprint.gridHeight,
    placementAnchor: getPlacementAnchor(product),
    imageOffset,
  });
  const imageTranslateY = getPlacementType(product) === 'floor' ? FLOOR_FURNITURE_IMAGE_TRANSLATE_Y : 0;

  return {
    footprint,
    displaySize,
    imageAnchor,
    screenAnchor,
    imageTranslateY,
    containerStyle: {
      left: `${screenAnchor.x}%`,
      top: `${screenAnchor.y}%`,
      width: `${(displaySize.width / 320) * 100}%`,
      height: `${(displaySize.height / 320) * 100}%`,
      transform: `translate(-${imageAnchor.x * 100}%, -${imageAnchor.y * 100}%)`,
    },
    imageStyle: imageTranslateY ? {
      '--furniture-image-translate-y': `${imageTranslateY}px`,
      transform: `translateY(${imageTranslateY}px)`,
    } : undefined,
  };
};
