import type { Member } from '../types'

export function MemberAvatar({ member, size = 32 }: { member: Pick<Member, 'prenom' | 'nom' | 'photoUrl'>; size?: number }) {
  const style = { width: size, height: size }
  if (member.photoUrl) {
    return <img src={member.photoUrl} alt="" loading="lazy" className="shrink-0 rounded-full object-cover" style={style} />
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-medium text-gray-500"
      style={style}
      aria-hidden
    >
      {(member.prenom[0] ?? '') + (member.nom[0] ?? '')}
    </span>
  )
}
