import { getGridFootprint } from '../furniture/furnitureInventory.js';
import { getPlacementAnchor } from './placementZones.js';
import { getFurnitureScreenAnchor } from './roomGrid.js';
import { resolveFurnitureSize } from './furnitureSizing.js';

// The placement preview alone is rendered above this final, floor-based layout.
export const PREVIEW_FURNITURE_VISUAL_LIFT_Y = -45;

export const getFurnitureVisualStyle = (visualLiftY = 0) => visualLiftY
  ? { transform: `translateY(${visualLiftY}px)` }
  : undefined;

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
  return {
    footprint,
    displaySize,
    imageAnchor,
    screenAnchor,
    containerStyle: {
      left: `${screenAnchor.x}%`,
      top: `${screenAnchor.y}%`,
      width: `${(displaySize.width / 320) * 100}%`,
      height: `${(displaySize.height / 320) * 100}%`,
      transform: `translate(-${imageAnchor.x * 100}%, -${imageAnchor.y * 100}%)`,
    },
  };
};
