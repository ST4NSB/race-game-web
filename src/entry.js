import './entry.css';

// Desktop-mode iPads report a Mac user agent. Touch alone also matches laptops.
const mobile =
  navigator.userAgentData?.mobile ||
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) ||
  (matchMedia('(pointer: coarse) and (hover: none)').matches &&
    !matchMedia('(any-pointer: fine)').matches && !/Windows/.test(navigator.userAgent));

if (mobile) {
  document.querySelector('#pc-notice').hidden = false;
} else {
  document.querySelector('#app').hidden = false;
  import('./main.js');
}
