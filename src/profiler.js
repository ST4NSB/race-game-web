export function profiler(renderer) {
  const gl = renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pending = [],
    samples = {};
  let active;
  function end() {
    if (!active) return;
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    pending.push(active);
    active = null;
  }
  function begin(name) {
    end();
    if (!ext) return;
    const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
    while (
      pending.length &&
      (disjoint || gl.getQueryParameter(pending[0].query, gl.QUERY_RESULT_AVAILABLE))
    ) {
      const { query, label } = pending.shift();
      if (!disjoint) {
        const list = (samples[label] ??= []);
        list.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
        if (list.length > 300) list.shift();
      }
      gl.deleteQuery(query);
    }
    if (pending.length > 64) return;
    active = { query: gl.createQuery(), label: name };
    gl.beginQuery(ext.TIME_ELAPSED_EXT, active.query);
  }
  return {
    begin,
    end,
    report() {
      return Object.fromEntries(
        Object.entries(samples).map(([k, a]) => [k, a.reduce((x, y) => x + y) / a.length]),
      );
    },
  };
}
