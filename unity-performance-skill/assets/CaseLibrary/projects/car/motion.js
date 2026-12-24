// A single Unity frame index drives every receiver and both halves of the wipe.
const lightingFPS = 30;
const lightingSheets = [
  {"file":"lamps","width":960,"columns":3,"ids":["direct","key","point","sun","bare","static"]},
  {"file":"bounce","width":704,"columns":3,"ids":["key","indirect","mask","distance","unlitProbes","probes"]},
  {"file":"moving","width":960,"columns":2,"ids":["moving","surface"]},
  {"file":"room","width":704,"columns":3,"ids":["native","none","noBox","custom","once","each","sliced","off","noAO"]}
];
