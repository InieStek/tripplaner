export function getPlaceNameFromDisplayName(displayName: string) {
  return displayName.split(",")[0]?.trim() ?? "";
}
