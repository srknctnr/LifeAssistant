/** true inside the packaged Android app, false in any browser or PWA */
export const isNativeApp = import.meta.env.MODE === 'android'
