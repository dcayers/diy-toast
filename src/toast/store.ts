import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { produce } from "immer";
import { v4 as uuidv4 } from "uuid";
import { Actions, Position, State } from "./types";

/** Where a toast goes when it names no position, or one that is not known. */
export const DEFAULT_POSITION: Position = "top-right";

const VERTICAL = ["top", "bottom", "center"];
const HORIZONTAL = ["left", "right", "center"];

/**
 * Returns the position if it is one the container knows, and the default
 * otherwise. Callers outside TypeScript can pass anything, and a missing or
 * unknown position would otherwise crash the toast or place it nowhere.
 */
export const toPosition = (position: unknown): Position => {
  if (typeof position !== "string") return DEFAULT_POSITION;
  const [vertical, horizontal, ...rest] = position.split("-");
  return VERTICAL.includes(vertical) &&
    HORIZONTAL.includes(horizontal) &&
    rest.length === 0
    ? (position as Position)
    : DEFAULT_POSITION;
};

const useToastStore = create(
  subscribeWithSelector<State & Actions>((set) => ({
    notifications: [],
    addNotification: (notification) =>
      set(
        produce<State>((state) => {
          state.notifications.push({
            id: uuidv4(),
            ...notification,
            position: toPosition(notification.position),
          });
        })
      ),
    removeNotification: (id) =>
      set(
        produce<State>((state) => {
          state.notifications = state.notifications.filter(
            (notification) => notification.id !== id
          );
        })
      ),
  }))
);

export default useToastStore;
