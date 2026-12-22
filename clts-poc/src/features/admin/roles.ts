import { SCREEN_ACCESS } from '../../app/access.ts'
import type { RoleId } from '../../store/types.ts'

/** Every role, in the order a case moves. */
export const ROLES = Object.keys(SCREEN_ACCESS) as RoleId[]
