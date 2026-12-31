const kShapes: Record<string, string> = {
  Tank: 'M12 2 21 5v7c0 5-3.6 8.4-9 10-5.4-1.6-9-5-9-10V5z',
  Damage: 'M10.5 1h3v6h-3zM10.5 17h3v6h-3zM1 10.5h6v3H1zM17 10.5h6v3h-6zM10 10h4v4h-4z',
  Support: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z'
};

export const kRoleColours: Record<string, string> = {
  Tank: 'var(--color-tank)', Damage: 'var(--color-damage)', Support: 'var(--color-support)'
};

export const RoleIcon = ({ role, size = 16, colour }: { role: string, size?: number, colour?: string }) => kShapes[role] ? (
  <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={role} className="shrink-0">
    <path d={kShapes[role]} fill={colour || kRoleColours[role]} />
  </svg>
) : null;
