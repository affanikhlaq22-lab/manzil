import ajrak from './bus.svg?raw'
const electric = `<svg viewBox="0 0 24 46" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="1" width="20" height="44" rx="10" fill="#faf9f6" stroke="#102440" stroke-width="1.6"/><path d="M4 12q8-9 16 0l-1 4H5z" fill="#102440"/><rect x="6" y="19" width="12" height="18" rx="6" fill="#2f4a75"/><path d="M13 22l-5 7h4l-1 6 5-8h-4z" fill="#fff"/></svg>`
const company = `<svg viewBox="0 0 24 46" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="1" width="20" height="44" rx="4" fill="#d9dee8" stroke="#102440" stroke-width="1.6"/><rect x="4" y="5" width="16" height="7" rx="2" fill="#102440"/><path d="M5 16h14M5 40h14" stroke="#102440" stroke-width="2"/><path d="M12 22l8 4-8 4-8-4z M8 30v4q4 3 8 0v-4" fill="#102440"/></svg>`
export const busType = (route: string) =>
  route === 'G-7'
    ? { name: 'Electric', art: electric, owner: 'Green Line Electric (demo)' }
    : route === 'D-11'
      ? { name: 'University / Company', art: company, owner: 'Campus Shuttle Co. (demo)' }
      : { name: 'Ajrak minibus', art: ajrak, owner: 'W-11 Coach Union (demo)' }
