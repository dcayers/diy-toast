import { cn } from "@nextui-org/react";
import { motion, AnimatePresence } from "framer-motion";
import { ToastNotification } from "./notification";
import { useGroupedNotifications } from "./use-grouped-notifications";
import { makeVariants } from "./make-variants";

const styles = {
  positionTop: "[&_[data-position=top]]:top-[var(--toast-top)]",
  positionBottom: "[&_[data-position=bottom]]:bottom-[var(--toast-bottom)]",
  positionCenter:
    "[&>[data-position=center]]:top-1/2 [&>[data-position=center]]:-translate-y-1/2",
  placementLeft: "[&_[data-placement=left]]:left-[var(--toast-left)]",
  placementRight: "[&_[data-placement=right]]:right-[var(--toast-right)]",
  placementCenter:
    "[&>[data-placement=center]]:left-1/2 [&>[data-placement=center]]:-translate-x-1/2",
  transform:
    "[&>[data-position=center]]:!transform [&>[data-placement=center]]:!transform",
};

const formatAriaLabel = (shown: number, total: number) =>
  shown === total
    ? `${total} notification${total === 1 ? "" : "s"} available`
    : `${shown} of ${total} notifications shown`;

/**
 * Keeps a region inside the viewport and lets it scroll when its toasts are
 * taller than that. The padding, undone by the negative margin, leaves room
 * for the toasts' shadows, which the scroll box would otherwise clip. A
 * centred axis keeps no margin: it is placed from the middle, so the margin
 * would shift it.
 */
const regionStyles =
  "max-h-[calc(100dvh-var(--toast-top)-var(--toast-bottom))] overflow-y-auto -m-4 p-4 data-[placement=center]:mx-0 data-[position=center]:my-0";

/** How many toasts each position shows at once when no `maxVisible` is given. */
export const DEFAULT_MAX_VISIBLE = 5;

interface ToastContainerProps {
  /**
   * The most toasts a position shows at once. Toasts past this wait, in the
   * order they were added, and show as earlier ones close. A waiting toast's
   * timer starts only once it shows, so toasts that never close by themselves
   * (`halted`) hold their place until the user closes them.
   * @default 5
   */
  maxVisible?: number;
}

export const ToastContainer = ({
  maxVisible = DEFAULT_MAX_VISIBLE,
}: ToastContainerProps = {}) => {
  const limit = Number.isFinite(maxVisible)
    ? Math.max(1, Math.floor(maxVisible))
    : DEFAULT_MAX_VISIBLE;
  const groups = useGroupedNotifications();
  return (
    <div
      className={cn(
        styles.positionTop,
        styles.positionBottom,
        styles.positionCenter,
        styles.placementLeft,
        styles.placementRight,
        styles.placementCenter,
        styles.transform
      )}
    >
      <AnimatePresence>
        {Object.entries(groups.value).map(([position, notifications]) => {
          const [vertical, horizontal] = position.split("-");
          const positionAttrs = {
            "data-position": vertical,
            "data-placement": horizontal,
          };
          return (
            <motion.div
              key={position}
              className={cn("fixed z-50 flex flex-col gap-4", regionStyles)}
              variants={makeVariants(position)}
              initial="initial"
              animate="animate"
              exit="exit"
              role="region"
              aria-label={formatAriaLabel(
                Math.min(notifications.length, limit),
                notifications.length
              )}
              {...positionAttrs}
            >
              <AnimatePresence>
                {notifications
                  .slice(0, limit)
                  .toReversed()
                  .map((notification) => (
                    <ToastNotification
                      key={"toast" + notification.id}
                      {...notification}
                    />
                  ))}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
