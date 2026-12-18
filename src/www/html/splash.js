var height = Math.max(
  document.documentElement.clientHeight,
  window.innerHeight || 0
);
var topInset = getComputedStyle(document.documentElement).getPropertyValue(
  "--safe-area-inset-top"
);
var bottomInset = getComputedStyle(document.documentElement).getPropertyValue(
  "--safe-area-inset-bottom"
);
height += parseInt(topInset, 10) || 0;
height += parseInt(bottomInset, 10) || 0;
var svg = document.getElementById("splashscreen").children[0];
svg.style.top = height / 2 - svg.getBoundingClientRect().height / 2 + "px";
svg.classList.add("show");
