const svg = (body: string, box = 24) => `<svg viewBox="0 0 ${box} ${box}" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const icon = {
  sound: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  muted: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5"/>'),
  full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  pause: svg('<path d="M8 5v14M16 5v14" stroke-width="3.4"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.5 2.4c-.8.4-1.1.9-1.1 1.7M12 16.6v.1"/>'),
  arrow: svg('<path d="M5 12h14m-6-6 6 6-6 6"/>'),
  left: svg('<path d="M19 12H5m6-6-6 6 6 6" stroke-width="3"/>'),
  right: svg('<path d="M5 12h14m-6-6 6 6-6 6" stroke-width="3"/>'),
  up: svg('<path d="M12 19V5m-6 6 6-6 6 6" stroke-width="3"/>'),
  down: svg('<path d="M12 5v14m-6-6 6 6 6-6" stroke-width="3"/>'),
  clock: svg('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.8M9.5 3h5M12 3v3"/>'),
  runner: svg('<circle cx="15.5" cy="4.2" r="2.1" fill="currentColor" stroke="none"/><path d="M8.2 9.2l4-2 3 1.6-2.4 5.2 3 2.6-.8 4.6M12.8 14l-2.6 3-4.4.4M15.2 8.8l1.8 2.6 3 .2" stroke-width="2.4"/>'),
  coin: '<i class="coin" aria-hidden="true"></i>',
};
const figure = (legs: string, torso: string, head: string) => `<svg viewBox="0 0 80 80" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${legs}" stroke="#09213F" stroke-width="8"/><path d="${torso}" stroke="#00BDB5" stroke-width="10"/></g>${head}</svg>`;
export const pose = {
  lean: figure('M36 46 30 70M38 46 48 70', 'M37 46 52 24', '<circle cx="58" cy="13" r="8" fill="#FF624D"/><path d="M12 26h16m-7-7 7 7-7 7" stroke="#FF624D" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
  jump: figure('M40 40 28 50l6 12M41 40l14 7-2 13', 'M40 40V20', '<circle cx="40" cy="9" r="8" fill="#FF624D"/><path d="M22 74h36" stroke="#FFCE45" stroke-width="5" stroke-linecap="round"/>'),
  duck: figure('M34 54l16-2-4 20M34 54l-8 18', 'M34 54l8-18', '<circle cx="50" cy="27" r="8" fill="#FF624D"/><path d="M12 10h56" stroke="#FFCE45" stroke-width="6" stroke-linecap="round"/>'),
};
