export interface VendorOption {
  id: number;
  name: string;
  /** Approved service-category ids; empty = not restricted to any category. */
  service_type_ids?: number[];
}

/**
 * The vendors who can take a given service order: those mapped to its
 * service's category, plus unmapped vendors (set up before mapping existed,
 * treated as unrestricted — mirrors Vendor::coversServiceType() on the server,
 * which still has the final say). Orders with no category see everyone.
 */
export function vendorsForOrder(
  vendors: VendorOption[] | undefined,
  order: { service?: { service_type_id?: number | null } | null } | null | undefined,
): VendorOption[] {
  const list = vendors ?? [];
  const typeId = order?.service?.service_type_id;

  if (!typeId) return list;

  return list.filter((v) => !v.service_type_ids?.length || v.service_type_ids.includes(typeId));
}
