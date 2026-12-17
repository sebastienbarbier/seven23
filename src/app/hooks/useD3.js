// Importing d3-transition registers selection.transition(). Without this explicit import, webpack drops it from the production bundle.
import "d3-transition";
import * as d3 from "d3";
import React from "react";

export const useD3 = (renderChartFn, dependencies) => {
  const ref = React.useRef();

  React.useEffect(() => {
    renderChartFn(d3.select(ref.current));
    return () => {};
  }, dependencies);

  return ref;
};
