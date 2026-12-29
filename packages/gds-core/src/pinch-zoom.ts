/** Whether the page is pinch-zoomed. Browser only. */
export const isGdsPinchZoomed = (): boolean => (window.visualViewport?.scale ?? 1) > 1.01;
