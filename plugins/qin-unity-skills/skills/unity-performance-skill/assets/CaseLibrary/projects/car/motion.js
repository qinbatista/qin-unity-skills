// Every tile in a sheet is a different Unity recording at the very same camera phase.
const lightingSheets = [
  {"file":"lamps","width":768,"columns":3,"ids":["direct","key","point","sun","bare","static"]},
  {"file":"bounce","width":704,"columns":3,"ids":["key","indirect","mask","distance","unlitProbes","probes"]},
  {"file":"moving","width":960,"columns":2,"ids":["moving","surface"]},
  {"file":"room","width":704,"columns":3,"ids":["native","none","noBox","custom","once","each","sliced","off","noAO"]}
];
