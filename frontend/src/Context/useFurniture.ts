import { useContext } from "react";
import { FurnitureContext } from "./furnitureContextDef";

export const useFurniture = () => {
  const context = useContext(FurnitureContext);
  if (!context) {
    throw new Error("useFurniture must be used within a FurnitureProvider");
  }
  return context;
};
