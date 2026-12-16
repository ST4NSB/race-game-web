const presets = {
  low: { dpr: 1, shadow: 0, compact: true },
  medium: { dpr: 1, shadow: 1024, compact: true, cube: 64, spacing: 6, ao: 4 },
  high: { dpr: 1, shadow: 2048, cube: 128, spacing: 2, ao: 8 },
  ultra: { dpr: 1.5, shadow: 3072, cube: 256, spacing: 1.15, ao: 12 },
  extreme: { dpr: 2, shadow: 4096, cube: 512, spacing: 0.55, ao: 24 },
};
export function graphics(params, renderer) {
  const hdr =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float');
  const request = params.get('quality');
  const name = !hdr ? 'low' : Object.hasOwn(presets, request) ? request : 'ultra';
  const select = document.querySelector('#quality');
  select.value = name;
  select.disabled = !hdr;
  const apply = document.querySelector('#apply');
  select.onchange = () => (apply.hidden = select.value === name);
  const volume = document.querySelector('#volume');
  const assist = document.querySelector('#assist');
  const scale = document.querySelector('#scale');
  if (params.has('volume')) volume.value = params.get('volume');
  if (params.has('assist')) assist.checked = params.get('assist') !== '0';
  if ([...scale.options].some((o) => o.value === params.get('scale'))) {
    scale.value = params.get('scale');
  }
  apply.onclick = () => {
    const url = new URL(location.href);
    url.searchParams.set('quality', select.value);
    url.searchParams.set('volume', volume.value);
    url.searchParams.set('assist', assist.checked ? '1' : '0');
    url.searchParams.set('scale', scale.value);
    location.assign(url);
  };
  return presets[name];
}
