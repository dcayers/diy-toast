import "@testing-library/jest-dom/vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { afterEach } from "vitest";
import { useToast } from "../toast/use-toast";

// Toasts appear and leave at once, so a test never waits for an animation.
MotionGlobalConfig.skipAnimations = true;

// The list of toasts outlives a component, so each test clears what it left.
afterEach(() => {
  cleanup();
  const { result, unmount } = renderHook(() => useToast());
  act(() => {
    for (const { id } of result.current.notifications) {
      result.current.removeNotification(id);
    }
  });
  unmount();
});
