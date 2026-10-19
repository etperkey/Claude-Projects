/**
 * Kline Lab -80C Freezer Inventory
 *
 * Maps cell line names to their tube cap colors for the "k" indicator.
 * Cell lines with two entries (like Raji + Raji Luc) get two "k" markers.
 */

// Map cell line name (as in cell_lines.json) → cap color(s)
// Each entry: { color, label } where label appears on hover
const FREEZER_INVENTORY = {
  'SU-DHL-4':   [{ color: '#f97316', label: 'Top Box — Orange cap' }],
  'SU-DHL-2':   [{ color: '#94a3b8', label: 'Top Box — Light Blue/Grey cap' }],
  'Daudi':      [{ color: '#c084fc', label: 'Top Box — Lavender cap' }],
  'Toledo':     [{ color: '#f97316', label: 'Top Box — Orange cap' }],
  'Raji':       [
    { color: '#92400e', label: 'Top Box — Raji, Brown cap' },
    { color: '#d4a574', label: 'Top Box — Raji Luc, Tan cap' }
  ],
  'OCI-Ly8':    [{ color: '#eab308', label: 'Bottom Box — Yellow cap' }],
  'HBL-1':      [{ color: '#f97316', label: 'Bottom Box — Orange cap' }],
  'HT':         [{ color: '#3b82f6', label: 'Bottom Box — Blue cap' }],
  'VAL':        [{ color: '#ec4899', label: 'Bottom Box — Pink cap' }],
  'SU-DHL-6':   [{ color: '#fb923c', label: 'Bottom Box — Salmon/Peach cap' }],
  'DB':         [{ color: '#92400e', label: 'Bottom Box — Brown cap' }],
  'WSU-DLCL2':  [{ color: '#86efac', label: 'Bottom Box — Light Green cap' }],
};

export default FREEZER_INVENTORY;
