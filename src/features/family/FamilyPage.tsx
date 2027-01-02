import {
  CalendarDays,
  Check,
  Clapperboard,
  Copy,
  KeyRound,
  Plus,
  Sparkles,
  Trash2,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'

import { askDelete } from '@/components/confirm'
import { Button } from '@/components/Button'
import { EmptyState } from '@/components/EmptyState'
import { LoadFailure } from '@/components/LoadFailure'
import { PageTransition } from '@/components/PageTransition'
import { Section } from '@/components/Section'
import { Segmented } from '@/components/Segmented'
import { Sheet } from '@/components/Sheet'
import { SkeletonRows } from '@/components/SkeletonRows'
import { Switch } from '@/components/Switch'
import { TextField } from '@/components/TextField'
import { useAuth } from '@/features/auth/useAuth'
import type {
  Family,
  FamilyMembership,
  FamilyModule as ModuleKey,
  ModuleShare,
} from '@/features/family/api'
import { GroupLedger } from '@/features/expenses/GroupLedger'
import { FamilySpace } from '@/features/family/FamilySpace'
import { MemberModuleSheet } from '@/features/family/MemberModuleSheet'
import {
  useAcceptInvite,
  useCancelInvite,
  useCreateFamily,
  useCreateInvite,
  useDeleteFamily,
  useInvites,
  useMemberships,
  useMyProfile,
  useRemoveMember,
  useSetShare,
  useShares,
  useUpdateFamily,
  useUpsertProfile,
} from '@/features/family/hooks'
import { generateInviteCode } from '@/features/family/invite-code'
import { describeError } from '@/lib/errors'
import { CURRENCIES, currencySymbol } from '@/lib/money'

const MODULES: { key: ModuleKey; label: string; icon: LucideIcon }[] = [
  { key: 'budget', label: 'Bütçe', icon: Wallet },
  { key: 'wishlist', label: 'İstekler', icon: Sparkles },
  { key: 'movies', label: 'Filmler', icon: Clapperboard },
  { key: 'calendar', label: 'Takvim', icon: CalendarDays },
]

const MODULE_LABELS = Object.fromEntries(
  MODULES.map((m) => [m.key, m.label]),
) as Record<ModuleKey, string>

type ShareChoice = 'off' | 'summary' | 'ask' | 'full'
type FamilyView = 'space' | 'expenses' | 'manage'

function levelSuffix(level: ModuleShare['level']): string {
  if (level === 'summary') return ' · özet'
  if (level === 'ask') return ' · sor'
  return ''
}

export function FamilyPage() {
  const { session } = useAuth()
  const profile = useMyProfile()
  const memberships = useMemberships()
  const shares = useShares()
  const invites = useInvites()

  const [selectedFamilyId, setSelectedFamilyId] = useState<string | null>(() =>
    localStorage.getItem('la-family'),
  )
  const [searchParams] = useSearchParams()
  // deep link from a trip: /family?view=expenses lands on the ledger
  const [view, setView] = useState<FamilyView>(() =>
    searchParams.get('view') === 'expenses' ? 'expenses' : 'space',
  )
  const [createOpen, setCreateOpen] = useState(false)
  const [joinOpen, setJoinOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [viewing, setViewing] = useState<{
    member: FamilyMembership
    share: ModuleShare
  } | null>(null)

  const userId = session?.user.id
  const allRows = memberships.data ?? []
  const myRows = allRows.filter((m) => m.user_id === userId)
  const myFamilies = myRows
    .map((m) => m.families)
    .filter((f): f is Family => f !== null)
  const selected =
    myFamilies.find((f) => f.id === selectedFamilyId) ?? myFamilies[0] ?? null

  useEffect(() => {
    if (selected) localStorage.setItem('la-family', selected.id)
  }, [selected])

  const familyMembers = selected
    ? allRows.filter((m) => m.family_id === selected.id)
    : []
  const isOwner =
    myRows.find((m) => m.family_id === selected?.id)?.role === 'owner'
  const familyShares = (shares.data ?? []).filter(
    (s) => s.family_id === selected?.id,
  )
  const pendingInvites = (invites.data ?? []).filter(
    (i) => i.family_id === selected?.id && i.status === 'pending',
  )

  const isLoading = profile.isPending || memberships.isPending

  return (
    <PageTransition>
      <h1 className="text-2xl font-semibold tracking-tight">Gruplarım</h1>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">
        Ailen ve grupların: ortak kasa, paylaşılan bütçe, hedefler ve planlar.
      </p>

      {profile.isError || memberships.isError ? (
        <div className="mt-6">
          <LoadFailure
            what="Grupların"
            error={profile.error ?? memberships.error}
            onRetry={() => {
              void profile.refetch()
              void memberships.refetch()
            }}
          />
        </div>
      ) : isLoading ? (
        <div className="mt-6">
          <SkeletonRows />
        </div>
      ) : !profile.data ? (
        <ProfileGate />
      ) : myFamilies.length === 0 ? (
        <div className="mt-6 space-y-3">
          <button
            onClick={() => setCreateOpen(true)}
            className="block w-full rounded-3xl border border-dashed border-ink-200 bg-white/60 p-5 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/40 dark:border-ink-800 dark:bg-ink-900/60 dark:hover:border-brand-700 dark:hover:bg-brand-500/10"
          >
            <p className="flex items-center gap-2 font-semibold text-brand-600 dark:text-brand-400">
              <Plus size={17} /> Grup kur
            </p>
            <p className="mt-1.5 text-sm text-ink-500 dark:text-ink-400">
              Aile, ev arkadaşların ya da tatil ekibin için bir grup kur.
            </p>
          </button>
          <button
            onClick={() => setJoinOpen(true)}
            className="block w-full rounded-3xl border border-dashed border-ink-200 bg-white/60 p-5 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/40 dark:border-ink-800 dark:bg-ink-900/60 dark:hover:border-brand-700 dark:hover:bg-brand-500/10"
          >
            <p className="flex items-center gap-2 font-semibold text-brand-600 dark:text-brand-400">
              <KeyRound size={17} /> Davet kodum var
            </p>
            <p className="mt-1.5 text-sm text-ink-500 dark:text-ink-400">
              Sana gönderilen 6 haneli kodla gruba katıl.
            </p>
          </button>
        </div>
      ) : (
        <>
          <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
            {myFamilies.map((family) => (
              <button
                key={family.id}
                onClick={() => setSelectedFamilyId(family.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  selected?.id === family.id
                    ? 'bg-brand-600 text-white'
                    : 'bg-ink-100 text-ink-500 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-400 dark:hover:bg-ink-700'
                }`}
              >
                {family.name}
              </button>
            ))}
            <button
              onClick={() => setCreateOpen(true)}
              aria-label="Yeni grup kur"
              className="shrink-0 rounded-full bg-ink-100 px-2.5 py-1.5 text-ink-500 transition-colors hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-400 dark:hover:bg-ink-700"
            >
              <Plus size={16} />
            </button>
            <button
              onClick={() => setJoinOpen(true)}
              aria-label="Kod ile katıl"
              className="shrink-0 rounded-full bg-ink-100 px-2.5 py-1.5 text-ink-500 transition-colors hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-400 dark:hover:bg-ink-700"
            >
              <KeyRound size={16} />
            </button>
          </div>

          {selected && (
            <>
              <div className="mt-5">
                <Segmented<FamilyView>
                  options={[
                    { value: 'space', label: 'Özet' },
                    { value: 'expenses', label: 'Ortak Kasa' },
                    { value: 'manage', label: 'Yönetim' },
                  ]}
                  value={view}
                  onChange={setView}
                />
              </div>

              {view === 'space' ? (
                <FamilySpace
                  family={selected}
                  members={familyMembers}
                  shares={familyShares}
                />
              ) : view === 'expenses' ? (
                <GroupLedger
                  familyId={selected.id}
                  currency={selected.currency}
                  members={familyMembers.map((m) => ({
                    userId: m.user_id,
                    name: m.profiles?.display_name ?? 'Üye',
                    isSelf: m.user_id === userId,
                  }))}
                />
              ) : (
                <>
                  <Section title="Üyeler">
                    <ul className="space-y-1.5">
                      {familyMembers.map((member) => {
                        const memberShares = familyShares.filter(
                          (s) => s.user_id === member.user_id,
                        )
                        const isSelf = member.user_id === userId
                        return (
                          <li
                            key={member.id}
                            className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-2.5 shadow-sm shadow-ink-200/60 dark:bg-ink-900 dark:shadow-none"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">
                                {member.profiles?.display_name ?? 'Üye'}
                                {isSelf && (
                                  <span className="text-ink-400"> · sen</span>
                                )}
                              </p>
                              <p className="text-xs text-ink-400">
                                {member.role === 'owner' ? 'Yönetici' : 'Üye'}
                              </p>
                              {memberShares.length > 0 && (
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  {memberShares.map((share) =>
                                    isSelf ? (
                                      <span
                                        key={share.id}
                                        className="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-medium text-ink-500 dark:bg-ink-800 dark:text-ink-400"
                                      >
                                        {MODULE_LABELS[share.module]}
                                        {levelSuffix(share.level)}
                                      </span>
                                    ) : (
                                      <button
                                        key={share.id}
                                        onClick={() =>
                                          setViewing({ member, share })
                                        }
                                        className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-600 transition-colors hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:hover:bg-brand-500/20"
                                      >
                                        {MODULE_LABELS[share.module]}
                                        {levelSuffix(share.level)}
                                      </button>
                                    ),
                                  )}
                                </div>
                              )}
                            </div>
                            {isOwner && !isSelf && (
                              <RemoveMemberButton
                                memberRowId={member.id}
                                name={member.profiles?.display_name ?? 'Üye'}
                              />
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </Section>

                  {isOwner && (
                    <Section title="Davetler" onAdd={() => setInviteOpen(true)}>
                      {pendingInvites.length === 0 ? (
                        <EmptyState text="Bekleyen davet yok. + ile e-posta adresine kod oluştur." />
                      ) : (
                        <ul className="space-y-1.5">
                          {pendingInvites.map((invite) => (
                            <InviteRow key={invite.id} invite={invite} />
                          ))}
                        </ul>
                      )}
                    </Section>
                  )}

                  <Section title="Paylaşımlarım">
                    <p className="mb-3 text-xs text-ink-400">
                      <strong>Tam:</strong> eklediğin her kayıt otomatik Grup
                      Özeti&apos;ne düşer. <strong>Sor:</strong> eklerken
                      &quot;Sadece ben / Aile ile&quot; diye sorulur.{' '}
                      <strong>Özet</strong> (bütçe): yalnızca toplamlar görünür,
                      kalemler görünmez.
                    </p>
                    <ul className="space-y-2.5">
                      {MODULES.map((module) => (
                        <ShareRow
                          key={module.key}
                          familyId={selected.id}
                          module={module}
                          current={
                            familyShares.find(
                              (s) =>
                                s.module === module.key && s.user_id === userId,
                            ) ?? null
                          }
                        />
                      ))}
                    </ul>
                  </Section>

                  {isOwner && (
                    <Section title="Grup ayarları">
                      <GroupSettings family={selected} />
                    </Section>
                  )}

                  <div className="mt-8">
                    {isOwner ? (
                      <DangerButton
                        label="Grubu sil"
                        note="Üyelikler, davetler, ortak kasa, grubun market listesi ve yemek planı silinir. Kişisel kayıtların durur."
                        familyId={selected.id}
                        mode="delete"
                      />
                    ) : (
                      <DangerButton
                        label="Gruptan ayrıl"
                        note="Gruptakiler kayıtlarını göremez olur. Kişisel kayıtların durur."
                        memberRowId={
                          myRows.find((m) => m.family_id === selected.id)?.id
                        }
                        mode="leave"
                      />
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Grup kur"
      >
        <CreateFamilyForm onDone={() => setCreateOpen(false)} />
      </Sheet>
      <Sheet
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Kod ile katıl"
      >
        <JoinForm onDone={() => setJoinOpen(false)} />
      </Sheet>
      <Sheet
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Üye davet et"
      >
        {selected && (
          <InviteForm
            familyId={selected.id}
            onDone={() => setInviteOpen(false)}
          />
        )}
      </Sheet>
      {viewing && (
        <MemberModuleSheet
          member={viewing.member}
          share={viewing.share}
          open
          onClose={() => setViewing(null)}
        />
      )}
    </PageTransition>
  )
}

// Membership needs a display name (members see each other by name)
function ProfileGate() {
  const { session } = useAuth()
  const upsert = useUpsertProfile()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!session) return
    try {
      await upsert.mutateAsync({
        userId: session.user.id,
        displayName: name.trim(),
      })
    } catch (e) {
      setError(describeError(e) ?? 'Kaydedilemedi, tekrar dene.')
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 space-y-4 rounded-3xl bg-white p-5 shadow-sm shadow-ink-200/60 dark:bg-ink-900 dark:shadow-none"
    >
      <p className="text-sm text-ink-500 dark:text-ink-400">
        Grup üyeleri seni bu adla görecek. Önce kendini tanıtalım:
      </p>
      <TextField
        label="Görünen adın"
        required
        placeholder="Serkan"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      <Button type="submit" isLoading={upsert.isPending} className="w-full">
        Devam et
      </Button>
    </form>
  )
}

const selectClass =
  'w-full rounded-xl border border-ink-200 bg-white px-4 py-3 text-base text-ink-900 transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100 focus:outline-none dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100 dark:focus:border-brand-500 dark:focus:ring-brand-500/20'

function CurrencyField({
  value,
  onChange,
  hint,
}: {
  value: string
  onChange: (value: string) => void
  hint?: string
}) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-ink-700 dark:text-ink-300"
      >
        Ortak kasa para birimi
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={selectClass}
      >
        {CURRENCIES.map((code) => (
          <option key={code} value={code}>
            {currencySymbol(code)} {code}
          </option>
        ))}
      </select>
      {hint && <p className="text-xs text-ink-400">{hint}</p>}
    </div>
  )
}

function CreateFamilyForm({ onDone }: { onDone: () => void }) {
  const { session } = useAuth()
  const create = useCreateFamily()
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState<string>('TRY')
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!session) return
    try {
      await create.mutateAsync({
        userId: session.user.id,
        name: name.trim(),
        currency,
      })
      onDone()
    } catch (e) {
      setError(describeError(e) ?? 'Kaydedilemedi, tekrar dene.')
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <TextField
        label="Grup adı"
        required
        placeholder="Çetiner Ailesi, Ev, Kapadokya 2026…"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <CurrencyField
        value={currency}
        onChange={setCurrency}
        hint="Ortak harcamalar bu para biriminde tutulur. Kişisel bütçen etkilenmez."
      />
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      <Button type="submit" isLoading={create.isPending} className="w-full">
        Kur
      </Button>
    </form>
  )
}

// Owner-only: renaming the group and switching the ledger's currency
function GroupSettings({ family }: { family: Family }) {
  const update = useUpdateFamily()
  const [name, setName] = useState(family.name)
  const [currency, setCurrency] = useState(family.currency)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const dirty = name.trim() !== family.name || currency !== family.currency

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('Gruba bir ad ver.')
      return
    }
    try {
      await update.mutateAsync({
        id: family.id,
        patch: { name: name.trim(), currency },
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (e) {
      setError(describeError(e) ?? 'Kaydedilemedi, tekrar dene.')
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <TextField
        label="Grup adı"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <CurrencyField
        value={currency}
        onChange={setCurrency}
        hint="Daha önce girilmiş harcamalar kendi para biriminde kalır; bundan sonrakiler bu birime yazılır."
      />
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      <Button
        type="submit"
        isLoading={update.isPending}
        disabled={!dirty}
        className="w-full"
      >
        {saved ? 'Kaydedildi ✓' : 'Kaydet'}
      </Button>
    </form>
  )
}

function JoinForm({ onDone }: { onDone: () => void }) {
  const accept = useAcceptInvite()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await accept.mutateAsync(code.trim())
      onDone()
    } catch (e) {
      setError(describeError(e) ?? 'Katılım başarısız, kodu kontrol et.')
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <TextField
        label="Davet kodu"
        required
        placeholder="ör. K7M2PX"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
      />
      <p className="text-xs text-ink-400">
        Kod, davetin gönderildiği e-posta adresiyle giriş yapmış olmanı
        gerektirir.
      </p>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      <Button type="submit" isLoading={accept.isPending} className="w-full">
        Katıl
      </Button>
    </form>
  )
}

function InviteForm({
  familyId,
  onDone,
}: {
  familyId: string
  onDone: () => void
}) {
  const { session } = useAuth()
  const create = useCreateInvite()
  const [email, setEmail] = useState('')
  const [createdCode, setCreatedCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!session) return
    setError(null)
    const code = generateInviteCode()
    try {
      await create.mutateAsync({
        family_id: familyId,
        invited_email: email.trim().toLowerCase(),
        code,
        invited_by: session.user.id,
      })
      setCreatedCode(code)
    } catch (e) {
      setError(describeError(e) ?? 'Davet oluşturulamadı, tekrar dene.')
    }
  }

  if (createdCode) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-ink-500 dark:text-ink-400">
          Davet hazır! Bu kodu {email} adresinin sahibiyle paylaş — uygulamaya
          kayıt olup Gruplarım → kod ile katılabilir. Kod 7 gün geçerli.
        </p>
        <p className="text-3xl font-bold tracking-[0.3em] tabular-nums">
          {createdCode}
        </p>
        <CopyButton text={createdCode} />
        <Button onClick={onDone} variant="ghost" className="w-full">
          Tamam
        </Button>
      </div>
    )
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <TextField
        label="Davet edilecek e-posta"
        type="email"
        required
        placeholder="es@ornek.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <p className="text-xs text-ink-400">
        Kod yalnızca bu e-postayla giriş yapan kişi tarafından kullanılabilir.
      </p>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      <Button type="submit" isLoading={create.isPending} className="w-full">
        Kod oluştur
      </Button>
    </form>
  )
}

function InviteRow({
  invite,
}: {
  invite: { id: string; invited_email: string; code: string }
}) {
  const cancel = useCancelInvite()
  return (
    <li className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 shadow-sm shadow-ink-200/60 dark:bg-ink-900 dark:shadow-none">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{invite.invited_email}</p>
        <p className="text-xs text-ink-400 tabular-nums">Kod: {invite.code}</p>
      </div>
      <CopyButton text={invite.code} compact />
      <button
        aria-label="Daveti iptal et"
        onClick={() =>
          void askDelete({
            title: `${invite.invited_email} daveti iptal edilsin mi?`,
            detail: 'Kod bir daha çalışmaz, yeni davet göndermen gerekir.',
            action: 'İptal et',
            run: () => cancel.mutateAsync(invite.id),
          })
        }
        className="rounded-full p-1.5 text-ink-300 transition-colors hover:bg-red-50 hover:text-red-500 dark:text-ink-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
      >
        <Trash2 size={15} />
      </button>
    </li>
  )
}

function CopyButton({ text, compact }: { text: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable — user can copy manually
    }
  }

  if (compact) {
    return (
      <button
        aria-label="Kodu kopyala"
        onClick={copy}
        className="rounded-full p-1.5 text-ink-300 transition-colors hover:bg-brand-50 hover:text-brand-600 dark:text-ink-600 dark:hover:bg-brand-500/10 dark:hover:text-brand-400"
      >
        {copied ? <Check size={15} /> : <Copy size={15} />}
      </button>
    )
  }

  return (
    <Button onClick={copy} className="w-full">
      {copied ? 'Kopyalandı ✓' : 'Kodu kopyala'}
    </Button>
  )
}

function ShareRow({
  familyId,
  module,
  current,
}: {
  familyId: string
  module: { key: ModuleKey; label: string; icon: LucideIcon }
  current: Pick<ModuleShare, 'level' | 'can_edit'> | null
}) {
  const { session } = useAuth()
  const setShare = useSetShare()
  const Icon = module.icon
  const value: ShareChoice = current ? current.level : 'off'
  const options =
    module.key === 'budget'
      ? [
          { value: 'off' as const, label: 'Kapalı' },
          { value: 'summary' as const, label: 'Özet' },
          { value: 'ask' as const, label: 'Sor' },
          { value: 'full' as const, label: 'Tam' },
        ]
      : [
          { value: 'off' as const, label: 'Kapalı' },
          { value: 'ask' as const, label: 'Sor' },
          { value: 'full' as const, label: 'Tam' },
        ]

  return (
    <li className="rounded-2xl bg-white p-4 shadow-sm shadow-ink-200/60 dark:bg-ink-900 dark:shadow-none">
      <div className="mb-2.5 flex items-center gap-2">
        <Icon size={16} className="text-brand-500" />
        <p className="text-sm font-medium">{module.label}</p>
      </div>
      <Segmented<ShareChoice>
        options={options}
        value={value}
        onChange={(next) =>
          session &&
          setShare.mutate({
            userId: session.user.id,
            familyId,
            module: module.key,
            level: next === 'off' ? null : next,
            // tapping the level you are on must not take the right away
            canEdit: next === value && current?.can_edit,
          })
        }
      />
      {module.key === 'budget' && current?.level === 'full' && (
        <div className="mt-3">
          <Switch
            checked={current.can_edit}
            label="Birlikte yönetelim: gruptakiler de ekleyip değiştirebilsin"
            onChange={(canEdit) =>
              session &&
              setShare.mutate({
                userId: session.user.id,
                familyId,
                module: 'budget',
                level: 'full',
                canEdit,
              })
            }
          />
        </div>
      )}
    </li>
  )
}

function RemoveMemberButton({
  memberRowId,
  name,
}: {
  memberRowId: string
  name: string
}) {
  const remove = useRemoveMember()
  return (
    <button
      aria-label={`${name} üyesini çıkar`}
      onClick={() =>
        void askDelete({
          title: `${name} gruptan çıkarılsın mı?`,
          detail:
            'Ortak bütçeyi, planları ve listeleri göremez olur. Geri gelmesi için yeniden davet etmen gerekir.',
          action: 'Çıkar',
          run: () => remove.mutateAsync(memberRowId),
        })
      }
      disabled={remove.isPending}
      className="rounded-full p-1.5 text-ink-300 transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-60 dark:text-ink-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
    >
      <Trash2 size={15} />
    </button>
  )
}

function DangerButton({
  label,
  note,
  familyId,
  memberRowId,
  mode,
}: {
  label: string
  note: string
  familyId?: string
  memberRowId?: string
  mode: 'delete' | 'leave'
}) {
  const deleteFamily = useDeleteFamily()
  const removeMember = useRemoveMember()
  const isPending = deleteFamily.isPending || removeMember.isPending

  function handleClick() {
    if (mode === 'delete' && familyId) {
      void askDelete({
        title: 'Grup silinsin mi?',
        detail: note,
        run: () => deleteFamily.mutateAsync(familyId),
      })
    }
    if (mode === 'leave' && memberRowId) {
      void askDelete({
        title: 'Gruptan ayrılıyor musun?',
        detail: `${note} Geri dönmek için yeniden davet edilmen gerekir.`,
        action: 'Ayrıl',
        run: () => removeMember.mutateAsync(memberRowId),
      })
    }
  }

  return (
    <div>
      <button
        onClick={handleClick}
        disabled={isPending}
        className="w-full rounded-xl py-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-500/10"
      >
        {label}
      </button>
      <p className="mt-1 text-center text-xs text-ink-400">{note}</p>
    </div>
  )
}
