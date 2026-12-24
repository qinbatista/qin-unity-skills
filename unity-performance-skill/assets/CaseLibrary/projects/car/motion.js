// Render one common timeline. Adjacent tiles always share the same receiver pose.
const lightingFPS = 30;
const lightingSheets = [
  {"file":"lamps","width":1152,"columns":2,"ids":["direct","static"]},
  {"file":"bounce","width":960,"columns":2,"ids":["direct","surface","lightmap","probes"]},
  {"file":"moving","width":960,"columns":2,"ids":["directGlow","surfaceGlow","lightmapGlow","probesGlow"]},
  {"file":"room","width":1280,"columns":2,"ids":["probesGlow","staticCube","bothCube","realtimeCube"]}
];
