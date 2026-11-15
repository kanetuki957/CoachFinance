import React from 'react';
import { getProductById, isProductImagePath } from '../../domain/shop/productCatalog';
import { getDepthOrder, getFurnitureFloorContact } from '../../domain/room/depthOrder';
import { getFurnitureImageLayout } from '../../domain/room/furnitureImageLayout';

export const RoomFurniture = ({ items, onEdit, disabled = false }) => items.map((item) => {
  const product = getProductById(item.furnitureId);
  if (!product?.isFurniture) return null;
  const layout = getFurnitureImageLayout({ product, gridX: item.gridX, gridY: item.gridY, orientation: item.orientation });
  const { footprint } = layout;
  const image = footprint.image;
  const floorContact = getFurnitureFloorContact({ product, gridX: item.gridX, gridY: item.gridY, gridWidth: footprint.gridWidth, gridHeight: footprint.gridHeight });
  return <button key={item.instanceId} type="button" disabled={disabled} onClick={() => onEdit(item)} aria-label={`${product.name}を編集`} className="absolute touch-none select-none disabled:pointer-events-none" style={{ ...layout.containerStyle, zIndex: getDepthOrder({ floorContact }) }}>
    <span className={`block h-full w-full origin-bottom ${item.placedAt ? 'animate-[furniture-pop_.28s_ease-out]' : ''}`} style={layout.imageStyle}>{isProductImagePath(image) ? <img src={image} alt={product.name} draggable={false} className="pointer-events-none block h-full w-full object-contain drop-shadow-lg" /> : <span className="flex h-full w-full items-center justify-center text-[clamp(1.8rem,8vw,4rem)] drop-shadow-lg">{image}</span>}</span>
  </button>;
});
