// NoSearchPill - hides the Search pill above the dock.
// SpringBoard fades between the pill and the page dots with their alpha, so the pill is hidden with "hidden", which
// SpringBoard leaves alone. The pill can also have a separate glass view behind it, shared with the page dots.
function setHidden(view, hide) {
  whenGone(view, "setHidden:", 0);                      // SpringBoard puts it back by itself if the app goes away
  if (view.isHidden() !== hide) view.setHidden_(hide);
}
function apply(hide) {
  for (const pill of views("SBHSearchPillView")) setHidden(pill, hide);
  for (const accessory of views("SBFolderScrollAccessoryView")) {
    const pill = accessory.auxiliaryView();             // open folders have an accessory too, without a pill
    if (!pill || String(pill.class()) !== "SBHSearchPillView") continue;
    const glass = accessory.backgroundView();
    if (glass) setHidden(glass, hide);
  }
}
let on = true;
onSwitch(state => { on = state; apply(on); });
every(5, () => apply(on));                              // a pill that was made later (a rotation, another display)
apply(on);
