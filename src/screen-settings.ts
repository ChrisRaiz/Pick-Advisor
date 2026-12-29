const kKey = 'readScreen';

export const isScreenReadingOn = () => localStorage.getItem(kKey) !== 'off';
export const setScreenReading = (on: boolean) => localStorage.setItem(kKey, on ? 'on' : 'off');
