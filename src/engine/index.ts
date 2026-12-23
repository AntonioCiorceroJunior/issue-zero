// Public engine barrel export.
// Pure TypeScript: zero DOM, window, Canvas, or WebAudio imports.

export * from './types';
export { createRng, hashSeed } from './rng';
export {
  createInitialState,
  stepSimulation,
  applyAction,
  getUpgradeCost,
  buildIssueSummary,
} from './simulation';
export {
  getBuildingAtWorldPos,
  isWorldPosInsideBuilding,
  tileToWorld,
  worldToTile,
  createNeighborhoodMap,
} from './map';
export {
  ITEM_CATALOG,
  createItem,
  CRAFTING_RECIPES,
  craftRecipe,
  useConsumable,
  applyPlayerCustomization,
  BACKGROUNDS,
  getVocationForItem,
  getVocationForAbility,
  tryAssignVocation,
  getAbilityMaxLevel,
  canAddItemToInventory,
  addItemToInventory,
} from './items';
export { computeBlackHolePull } from './physics';
export { computeTopRole, calculateMvp } from './scoring';
