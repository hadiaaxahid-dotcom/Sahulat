'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { io, type Socket } from 'socket.io-client';
import {
  Activity, ArrowRight, ArrowUpRight, Bell, BriefcaseBusiness, CalendarDays, Check, CheckCheck,
  ChevronDown, CircleDollarSign, Clock3, CreditCard, Grid2X2, Heart, ImagePlus, LogOut, Menu,
  Search, ShieldCheck, Sparkles, Star, UserRound, Users, Wallet, Wrench, X
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '@/lib/api-client';
import ChatAssistant from './chat-assistant';
import ThemeToggle from './theme-toggle';

type Role = 'Customer' | 'Provider' | 'Admin';
type User = { _id: string; name: string; email: string; role: Role; phone?: string; profileImage?: string };
type ProviderInfo = { _id: string; displayName?: string; averageRating?: number; verificationStatus?: string };
type Service = {
  _id: string; name: string; nameUrdu?: string; description: string; descriptionUrdu?: string; price: number; location?: string; estimatedDurationMinutes: number;
  active?: boolean; provider?: ProviderInfo; category?: { name?: string; nameUrdu?: string };
};
type Booking = {
  _id: string; trackingNumber: string; status: string; amount: number; date: string; time: string;
  isPaid?: boolean;
  createdAt: string; service?: { name?: string }; provider?: ProviderInfo; customer?: { name?: string };
  statusHistory?: Array<{ previousStatus: string; newStatus: string; changedAt: string; note?: string }>;
};
type Notification = { _id: string; title: string; message: string; read: boolean; createdAt: string };
type Analytics = {
  totalUsers: number; totalProviders: number; verifiedProviders: number; pendingProviders: number;
  totalBookings: number; completedBookings: number; cancelledBookings: number; transactionVolume: number;
  monthlyBookings: Array<{ _id: { year: number; month: number }; count: number }>;
};
type AvailabilitySlot = { start: string; end: string };
type Availability = { date: string; slots: AvailabilitySlot[] };
type CategoryOption = { _id: string; name: string };
type ManagedProvider = { _id: string; displayName: string };
type ManagedCustomer = { _id: string; name: string; email: string; isActive: boolean };
type ProviderProfile = {
  _id: string;
  displayName: string;
  verificationStatus: 'Pending' | 'Approved' | 'Rejected' | 'Suspended';
  rejectionReason?: string;
  bio?: string;
  experience?: number;
  skills?: string[];
  serviceCategories?: string[];
  startingPrice?: number;
  location?: { area?: string };
};
type Panel = 'Overview' | 'Bookings' | 'Services' | 'Availability' | 'Wallet' | 'Notifications' | 'Verification' | 'Profile';

const demoAccounts = {
  Customer: { email: 'customer@sahulat.local', password: 'Customer123!' },
  Provider: { email: 'provider@sahulat.local', password: 'Provider123!' },
  Admin: { email: 'admin@sahulat.local', password: 'Admin123!' }
} satisfies Record<Role, { email: string; password: string }>;
const demoRoleSwitchEnabled = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS === 'true';

const statusNames: Record<string, string> = {
  Pending: 'Requested', Accepted: 'Accepted', 'Provider on the way': 'On the way',
  'In progress': 'In progress', Completed: 'Completed', Rejected: 'Rejected', Cancelled: 'Cancelled'
};

function money(value: number) {
  return `PKR ${Number(value || 0).toLocaleString('en-PK')}`;
}

function displayDate(value: string) {
  return new Date(value).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function Dashboard() {
  const router = useRouter();
  const socketRef = useRef<Socket | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [panel, setPanel] = useState<Panel>('Overview');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [toast, setToast] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [search, setSearch] = useState('');
  const [bookingTarget, setBookingTarget] = useState<Service | null>(null);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('');
  const [bookingAddress, setBookingAddress] = useState('');
  const [bookingDetails, setBookingDetails] = useState('');
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);

  const loadData = useCallback(async (role: Role) => {
    setErrorMessage('');
    const jobs: Promise<void>[] = [];
    if (role === 'Customer') {
      jobs.push(
        apiRequest<Booking[]>('/api/bookings?limit=50').then((result) => setBookings(result.data)),
        apiRequest<{ balance: number }>('/api/wallet').then((result) => setWalletBalance(result.data.balance)),
        apiRequest<Service[]>('/api/services?limit=30').then((result) => setServices(result.data)),
        apiRequest<Notification[]>('/api/notifications?limit=10').then((result) => setNotifications(result.data))
      );
    } else if (role === 'Provider') {
      jobs.push(
        apiRequest<Booking[]>('/api/bookings?limit=50').then((result) => setBookings(result.data)),
        apiRequest<Notification[]>('/api/notifications?limit=10').then((result) => setNotifications(result.data))
      );
    } else {
      jobs.push(
        apiRequest<Analytics>('/api/admin/analytics').then((result) => setAnalytics(result.data)),
        apiRequest<Booking[]>('/api/admin/bookings').then((result) => setBookings(result.data)),
        apiRequest<Notification[]>('/api/notifications?limit=10').then((result) => setNotifications(result.data))
      );
    }
    try {
      await Promise.all(jobs);
    } catch (caught) {
      setErrorMessage(caught instanceof Error ? caught.message : 'Could not load your Sahulat data.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<User | null>('/api/auth/me').then(async (result) => {
      if (!active) return;
      if (!result.data) {
        router.replace('/login');
        return;
      }
      setUser(result.data);
      await loadData(result.data.role);
    }).catch(() => {
      if (active) router.replace('/login');
    });
    return () => { active = false; };
  }, [loadData, router]);

  useEffect(() => {
    if (!user) return;
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:5000' : undefined);
    const socket = io(socketUrl, {
      auth: (callback) => {
        apiRequest<{ token: string }>('/api/auth/socket-token')
          .then((result) => callback({ token: result.data.token }))
          .catch(() => callback({}));
      },
      reconnection: true
    });
    socketRef.current = socket;
    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));
    const refresh = () => { void loadData(user.role); };
    socket.on('booking:new', refresh);
    socket.on('booking:statusUpdated', refresh);
    socket.on('notification:new', refresh);
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, loadData]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!bookingTarget?.provider?._id) {
      setAvailability([]);
      setAvailabilityError('');
      return;
    }
    let active = true;
    setAvailabilityLoading(true);
    setAvailabilityError('');
    const query = new URLSearchParams({ providerId: bookingTarget.provider._id });
    if (bookingDate) query.set('date', bookingDate);
    apiRequest<Availability[]>(`/api/providers/availability?${query}`)
      .then((result) => {
        if (!active) return;
        setAvailability(result.data);
        if (!bookingDate) {
          const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
          const next = result.data.find((day) => new Date(day.date).toISOString().slice(0, 10) >= today && day.slots.length > 0);
          if (next) setBookingDate(new Date(next.date).toISOString().slice(0, 10));
        }
      })
      .catch((caught) => {
        if (!active) return;
        setAvailability([]);
        setAvailabilityError(caught instanceof Error ? caught.message : 'Provider availability is temporarily unavailable.');
      })
      .finally(() => { if (active) setAvailabilityLoading(false); });
    return () => { active = false; };
  }, [bookingDate, bookingTarget]);

  const activeBookings = bookings.filter((booking) => ['Pending', 'Accepted', 'Provider on the way', 'In progress'].includes(booking.status));
  const completedBookings = bookings.filter((booking) => booking.status === 'Completed');
  const filteredServices = useMemo(() => services.filter((service) =>
    `${service.name} ${service.description} ${service.location || ''}`.toLowerCase().includes(search.toLowerCase())
  ), [services, search]);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    socketRef.current?.disconnect();
    router.replace('/');
    router.refresh();
  }

  async function switchDemoRole(role: Role) {
    try {
      await apiRequest<User>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(demoAccounts[role])
      });
      window.location.reload();
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : 'Demo login failed.');
    }
  }

  async function createBooking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bookingTarget?.provider?._id) return;
    setBookingBusy(true);
    try {
      const result = await apiRequest<Booking>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: bookingTarget._id,
          providerId: bookingTarget.provider._id,
          date: bookingDate,
          time: bookingTime,
          address: bookingAddress,
          details: bookingDetails
        })
      });
      setToast(`Booking ${result.data.trackingNumber} requested.`);
      setBookingTarget(null);
      setBookingDate('');
      setBookingTime('');
      setBookingAddress('');
      await loadData('Customer');
      setPanel('Bookings');
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : 'Could not request the booking.');
    } finally {
      setBookingBusy(false);
    }
  }

  async function updateBooking(booking: Booking, status: string) {
    try {
      await apiRequest(`/api/bookings/${booking._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setToast(`${booking.trackingNumber} updated.`);
      if (user) await loadData(user.role);
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : 'Booking update failed.');
    }
  }

  async function payBooking(booking: Booking) {
    if (walletBalance !== null && walletBalance < booking.amount) {
      setToast('Insufficient wallet funds. Ask an administrator to add simulated money before paying.');
      return;
    }
    setPaymentBusy(booking._id);
    try {
      await apiRequest('/api/wallet/transactions', {
        method: 'POST',
        body: JSON.stringify({ type: 'payment', bookingId: booking._id, idempotencyKey: crypto.randomUUID() })
      });
      setBookings((items) => items.map((item) => item._id === booking._id ? { ...item, isPaid: true } : item));
      setToast('Payment successful. Your receipt is ready in the booking record.');
      await loadData('Customer');
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : 'Payment could not be completed.');
    } finally {
      setPaymentBusy(null);
    }
  }

  async function markAllRead() {
    try {
      await apiRequest('/api/notifications', { method: 'PATCH', body: JSON.stringify({ readAll: true }) });
      setNotifications((items) => items.map((item) => ({ ...item, read: true })));
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : 'Could not update notifications.');
    }
  }

  async function decideProvider(providerId: string, verificationStatus: 'Approved' | 'Rejected') {
    try {
      await apiRequest(`/api/providers/${providerId}`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus })
      });
      setToast(`Provider ${verificationStatus.toLowerCase()}.`);
      await loadData('Admin');
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : 'Provider verification failed.');
    }
  }

  if (!user || busy) {
    return <main className="dashboard-loading"><span className="spinner spinner-dark" /><p>Getting your Sahulat ready…</p></main>;
  }

  const isCustomer = user.role === 'Customer';
  const isProvider = user.role === 'Provider';
  const isAdmin = user.role === 'Admin';
  const navItems: Array<{ name: Panel; icon: typeof Grid2X2 }> = [
    { name: 'Overview', icon: Grid2X2 },
    { name: isCustomer ? 'Bookings' : 'Bookings', icon: CalendarDays },
    ...(isCustomer || isProvider || isAdmin ? [{ name: 'Services' as Panel, icon: Search }] : []),
    ...(isProvider ? [{ name: 'Availability' as Panel, icon: CalendarDays }] : []),
    ...(isCustomer ? [{ name: 'Wallet' as Panel, icon: Wallet }] : []),
    ...(isAdmin ? [{ name: 'Verification' as Panel, icon: ShieldCheck }] : []),
    { name: 'Profile', icon: UserRound },
    { name: 'Notifications', icon: Bell }
  ];

  return (
    <main className="dashboard-page">
      <aside className={`dashboard-sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <Link className="brand dashboard-brand" href="/"><span className="brand-mark"><Sparkles size={18} /></span><span>sahulat<span className="brand-period">.</span></span></Link>
        <div className="workspace-label">YOUR WORKSPACE</div>
        <div className="sidebar-nav">
          {navItems.map(({ name, icon: Icon }) => (
            <button type="button" className={`sidebar-link ${panel === name ? 'active' : ''}`} key={name} onClick={() => { setPanel(name); setMobileMenu(false); }}>
              <Icon size={18} strokeWidth={1.8} /><span>{name}</span>{name === 'Notifications' && notifications.some((item) => !item.read) ? <i className="nav-unread" /> : null}
            </button>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><span className="sidebar-help-icon"><Heart size={16} /></span><b>Need a hand?</b><small>Your Sahulat assistant is here to help.</small></div>
          <button type="button" className="sidebar-link logout-link" onClick={logout}><LogOut size={17} />Sign out</button>
          <div className="sidebar-user"><span className="user-avatar">{user.profileImage ? <img src={user.profileImage} alt="" /> : user.name.slice(0, 1).toUpperCase()}</span><span><b>{user.name}</b><small>{user.role}</small></span><ChevronDown size={16} /></div>
        </div>
      </aside>

      {mobileMenu && <button className="sidebar-scrim" aria-label="Close menu" onClick={() => setMobileMenu(false)} />}
      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <button className="mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label="Open dashboard menu"><Menu size={20} /></button>
          <div className="breadcrumbs">Workspace <span>/</span> <b>{panel}</b></div>
          <div className="topbar-actions"><span className={`connection-pill ${socketConnected ? 'connected' : ''}`}><i />{socketConnected ? 'Live updates on' : 'Connecting'}</span><ThemeToggle /><button className="icon-button notification-button" onClick={() => setPanel('Notifications')} aria-label="Notifications"><Bell size={18} />{notifications.some((item) => !item.read) && <i />}</button><span className="topbar-date">{new Date().toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
        </header>
        <div className="dashboard-content">
          {errorMessage ? <div className="dashboard-error" role="alert"><span>{errorMessage}</span><button onClick={() => loadData(user.role)}>Retry</button></div> : null}
          <div className="dashboard-welcome"><div><span className="eyebrow">{isAdmin ? 'MARKETPLACE CONTROL' : isProvider ? 'YOUR PROFESSIONAL SPACE' : 'YOUR EVERYDAY, MADE EASIER'}</span><h1>{panel === 'Overview' ? <>Good {getGreeting()}, {user.name.split(' ')[0]}<span className="wave"> ✦</span></> : panel}</h1><p>{panel === 'Overview' ? dashboardSubtitle(user.role) : panelCopy(panel, user.role)}</p></div><div className="welcome-date"><CalendarDays size={15} />{new Date().toLocaleDateString('en-PK', { weekday: 'long', month: 'long', day: 'numeric' })}</div></div>

          {panel === 'Overview' ? (
            <>
              <div className="stat-grid">
                {isAdmin ? <>
                  <StatCard label="Total customers" value={analytics?.totalUsers ?? '—'} icon={Users} tone="mint" note="Across the marketplace" />
                  <StatCard label="Verified providers" value={analytics?.verifiedProviders ?? '—'} icon={ShieldCheck} tone="lilac" note={`${analytics?.pendingProviders ?? 0} pending applications`} />
                  <StatCard label="Total bookings" value={analytics?.totalBookings ?? '—'} icon={CalendarDays} tone="blue" note={`${analytics?.completedBookings ?? 0} completed`} />
                  <StatCard label="Simulated revenue" value={money(analytics?.transactionVolume || 0)} icon={CircleDollarSign} tone="peach" note="Successful wallet payments" />
                </> : isProvider ? <>
                  <StatCard label="Total jobs" value={bookings.length} icon={BriefcaseBusiness} tone="mint" note="Your booking history" />
                  <StatCard label="Requests to review" value={bookings.filter((item) => item.status === 'Pending').length} icon={Clock3} tone="lilac" note="Waiting for your response" />
                  <StatCard label="Active jobs" value={activeBookings.length} icon={Activity} tone="blue" note="Currently in progress" />
                  <StatCard label="Completed jobs" value={completedBookings.length} icon={Check} tone="peach" note="Nicely done" />
                </> : <>
                  <StatCard label="Your bookings" value={bookings.length} icon={CalendarDays} tone="mint" note="Every request, in one place" />
                  <StatCard label="In progress" value={activeBookings.length} icon={Activity} tone="lilac" note="We’ll keep you updated" />
                  <StatCard label="Completed" value={completedBookings.length} icon={Check} tone="blue" note="Good help, all sorted" />
                  <StatCard label="Wallet balance" value={walletBalance === null ? '—' : money(walletBalance)} icon={Wallet} tone="peach" note="Ready for your next booking" />
                </>}
              </div>
              <div className="dashboard-columns">
                <section className="dashboard-card recent-card">
                  <div className="card-heading"><div><span className="eyebrow">A QUICK LOOK</span><h2>{isProvider ? 'Recent jobs' : isAdmin ? 'Marketplace activity' : 'Recent bookings'}</h2></div><button className="text-link" onClick={() => setPanel('Bookings')}>See all <ArrowRight size={15} /></button></div>
                  {bookings.length ? <BookingList bookings={bookings.slice(0, 5)} role={user.role} onAction={updateBooking} onPay={payBooking} paymentBusy={paymentBusy} /> : <EmptyState title="Nothing booked just yet" text={isProvider ? 'New requests for your work will appear here.' : 'Find a service and make today a little easier.'} action={isCustomer ? () => setPanel('Services') : undefined} />}
                </section>
                <section className="dashboard-card activity-card">
                  <div className="card-heading"><div><span className="eyebrow">STAY IN THE LOOP</span><h2>Notifications</h2></div><button className="icon-button" onClick={() => setPanel('Notifications')} aria-label="View all notifications"><ArrowRight size={17} /></button></div>
                  {notifications.length ? <div className="notification-list">{notifications.slice(0, 4).map((notification) => <NotificationRow key={notification._id} item={notification} />)}</div> : <EmptyState title="All quiet here" text="Updates about your bookings will show up here." />}
                </section>
              </div>
              {isAdmin && analytics?.monthlyBookings?.length ? <section className="dashboard-card chart-card"><div className="card-heading"><div><span className="eyebrow">BOOKING ACTIVITY</span><h2>Monthly bookings</h2></div><span className="chart-caption">Live marketplace data</span></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.monthlyBookings.map((item) => ({ month: `${item._id.month}/${String(item._id.year).slice(-2)}`, count: item.count }))}><CartesianGrid stroke="#edf1f5" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 12 }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 12 }} /><Tooltip cursor={{ fill: '#effaf8' }} /><Bar dataKey="count" fill="#14b8a6" radius={[7, 7, 0, 0]} /></BarChart></ResponsiveContainer></div></section> : null}
              {isAdmin ? <WalletFundingPanel /> : null}
              {demoRoleSwitchEnabled ? <section className="demo-switch-card"><div><span className="eyebrow">PROTECTED DEMO ACCESS</span><h3>Try another role</h3><p>Switch demo accounts instantly without manually entering credentials.</p></div><div className="demo-switch-actions">{(Object.keys(demoAccounts) as Role[]).filter((role) => role !== user.role).map((role) => <button key={role} onClick={() => switchDemoRole(role)}>Open {role} <ArrowRight size={14} /></button>)}</div></section> : null}
            </>
          ) : null}

          {panel === 'Services' && isCustomer ? (
            <section className="dashboard-card services-panel">
              <div className="card-heading"><div><span className="eyebrow">GOOD HELP, CLOSE TO HOME</span><h2>Explore services</h2></div><label className="services-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search a service" /></label></div>
              {services.length ? <div className="service-cards">{filteredServices.map((service) => <article key={service._id} className="dashboard-service-card"><div className="service-card-top"><span className="service-card-icon"><Wrench size={20} /></span><span className="verified-pill"><ShieldCheck size={13} /> Verified</span></div><h3>{service.name}</h3><p>{service.description}</p><div className="service-provider"><span>{service.provider?.displayName || 'Local professional'}</span><span><Star size={13} fill="currentColor" /> {service.provider?.averageRating?.toFixed(1) || 'New'}</span></div><div className="service-card-bottom"><b>{money(service.price)}</b><button className="button button-primary button-small" disabled={!service.provider?._id} onClick={() => { setBookingDate(''); setBookingTime(''); setAvailability([]); setAvailabilityError(''); setBookingTarget(service); }}>{service.provider?._id ? 'Book' : 'Unavailable'} <ArrowRight size={14} /></button></div></article>)}</div> : <EmptyState title={search ? 'No matching services' : 'No services available yet'} text={search ? 'Try another search.' : 'Available services will appear when providers are approved.'} />}
            </section>
          ) : null}
          {panel === 'Services' && (isProvider || isAdmin) ? <ServiceManager role={isAdmin ? 'Admin' : 'Provider'} userName={user.name} /> : null}
          {panel === 'Availability' && isProvider ? <ProviderAvailabilityPanel /> : null}

          {panel === 'Bookings' ? <section className="dashboard-card bookings-panel"><div className="card-heading"><div><span className="eyebrow">YOUR SERVICE JOURNEY</span><h2>{isAdmin ? 'All marketplace bookings' : isProvider ? 'Jobs & requests' : 'Your bookings'}</h2></div><span className="records-count">{bookings.length} records</span></div>{bookings.length ? <BookingList bookings={bookings} role={user.role} onAction={updateBooking} onPay={payBooking} paymentBusy={paymentBusy} /> : <EmptyState title="No bookings yet" text="When a booking is created, you’ll find its timeline and status here." action={isCustomer ? () => setPanel('Services') : undefined} />}</section> : null}

          {panel === 'Wallet' && isCustomer ? <section className="wallet-layout"><div className="wallet-balance-card"><span className="wallet-overline"><Wallet size={16} /> SAHULAT WALLET</span><span className="wallet-balance-label">Available balance</span><strong>{walletBalance === null ? '—' : money(walletBalance)}</strong><span className="wallet-note">Use your wallet for secure simulated booking payments. Ask an administrator to add demo funds.</span><div className="wallet-card-shapes"><span /><span /></div></div><div className="dashboard-card wallet-info"><span className="value-icon mint"><ShieldCheck size={22} /></span><h2>Simple, secure checkout</h2><p>Payments are simulated. Administrators can add demo funds to your wallet; no real money or card details are collected.</p><div className="wallet-info-foot"><CreditCard size={16} /> No card details are collected</div></div><div className="dashboard-card wallet-activity"><div className="card-heading"><div><span className="eyebrow">PAYMENTS</span><h2>Your payment history</h2></div></div><p>Successful booking payments appear on the booking receipt.</p></div></section> : null}

          {panel === 'Notifications' ? <section className="dashboard-card notifications-panel"><div className="card-heading"><div><span className="eyebrow">YOUR UPDATES</span><h2>Notifications</h2></div><button className="text-link" onClick={markAllRead}><CheckCheck size={16} /> Mark all read</button></div>{notifications.length ? <div className="notification-list notification-list-full">{notifications.map((item) => <NotificationRow key={item._id} item={item} />)}</div> : <EmptyState title="You’re all caught up" text="Important booking and account updates will appear here." />}</section> : null}

          {panel === 'Verification' && isAdmin ? <VerificationQueue onDecide={decideProvider} /> : null}
          {panel === 'Profile' ? <ProfilePanel user={user} onSaved={setUser} /> : null}
        </div>
      </section>

      {bookingTarget ? <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBookingTarget(null); }}><section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-modal-title"><div className="modal-heading"><div><span className="eyebrow">NEW SERVICE REQUEST</span><h2 id="booking-modal-title">Book {bookingTarget.name}</h2></div><button className="icon-button" onClick={() => setBookingTarget(null)} aria-label="Close"><X size={19} /></button></div><p className="modal-price">{money(bookingTarget.price)} <span>· {bookingTarget.estimatedDurationMinutes} minutes</span></p><form onSubmit={createBooking} className="booking-form"><label>Date<input type="date" min={new Date().toISOString().slice(0, 10)} value={bookingDate} onChange={(event) => { setBookingDate(event.target.value); setBookingTime(''); }} required /></label><label>Available time<select value={bookingTime} onChange={(event) => setBookingTime(event.target.value)} required disabled={availabilityLoading || !availability.some((day) => day.slots.length)}><option value="">{availabilityLoading ? 'Loading availability…' : availability.some((day) => day.slots.length) ? 'Choose a time slot' : bookingDate ? 'No slots on this date — choose another' : 'No dates available yet'}</option>{availability.flatMap((day) => day.slots.map((slot) => <option value={slot.start} key={`${day.date}-${slot.start}`}>{slot.start} – {slot.end}</option>))}</select></label>{availabilityError ? <p className="inline-notice" role="alert">{availabilityError}</p> : !availabilityLoading && !availability.some((day) => day.slots.length) ? <p className="inline-notice">The provider needs to publish availability before you can book.</p> : null}<label>Service address<input value={bookingAddress} onChange={(event) => setBookingAddress(event.target.value)} maxLength={500} placeholder="Street, area, city" required /></label><label>Notes <span className="optional-label">Optional</span><textarea value={bookingDetails} onChange={(event) => setBookingDetails(event.target.value)} maxLength={3000} placeholder="Anything the professional should know?" /></label><div className="booking-modal-foot"><span><ShieldCheck size={15} /> You can track updates in your dashboard.</span><button className="button button-primary" disabled={bookingBusy || !bookingTime}>{bookingBusy ? 'Sending…' : 'Request booking'} <ArrowRight size={16} /></button></div></form></section></div> : null}
      <ChatAssistant />
      {toast ? <div className="toast-message" role="status">{toast}<button aria-label="Dismiss" onClick={() => setToast('')}><X size={15} /></button></div> : null}
    </main>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
}

function dashboardSubtitle(role: Role) {
  if (role === 'Admin') return 'A clear view of your marketplace, with every number from live platform data.';
  if (role === 'Provider') return 'Your work, requests, and updates all come together here.';
  return 'Your home for trusted help, upcoming bookings, and everyday peace of mind.';
}

function panelCopy(panel: Panel, role: Role) {
  if (panel === 'Services') {
    if (role === 'Admin') return 'Add verified provider listings and keep the marketplace catalog up to date.';
    if (role === 'Provider') return 'Publish and manage the services customers can book from your profile.';
    return 'Find local professionals and book a time that works for you.';
  }
  if (panel === 'Availability') return 'Publish the dates and appointment times customers can request.';
  if (panel === 'Bookings') return role === 'Provider' ? 'Review requests and keep each job moving.' : 'Follow each request from the first update to completion.';
  if (panel === 'Wallet') return 'A simple way to pay for your Sahulat bookings.';
  if (panel === 'Notifications') return 'Every important update, all in one place.';
  if (panel === 'Profile') return 'Keep your contact details and profile photo up to date.';
  return 'Review provider applications from the marketplace.';
}

function StatCard({ label, value, icon: Icon, tone, note }: { label: string; value: string | number; icon: typeof Grid2X2; tone: string; note: string }) {
  return <article className="stat-card"><span className={`stat-icon ${tone}`}><Icon size={19} /></span><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-note">{note}</span><span className={`stat-corner ${tone}`}><ArrowUpRight size={16} /></span></article>;
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: () => void }) {
  return <div className="empty-state"><span className="empty-icon"><Sparkles size={19} /></span><h3>{title}</h3><p>{text}</p>{action ? <button className="text-link" onClick={action}>Explore services <ArrowRight size={15} /></button> : null}</div>;
}

function StatusPill({ status }: { status: string }) {
  const key = status === 'Pending' ? 'requested' : status === 'In progress' ? 'progress' : status.toLowerCase().replaceAll(' ', '-');
  return <span className={`status-pill status-${key}`}><i />{statusNames[status] || status}</span>;
}

function BookingList({ bookings, role, onAction, onPay, paymentBusy }: {
  bookings: Booking[];
  role: Role;
  onAction: (booking: Booking, status: string) => void;
  onPay: (booking: Booking) => void;
  paymentBusy: string | null;
}) {
  return <div className="booking-list">{bookings.map((booking) => {
    const next = role === 'Provider' || role === 'Admin'
      ? booking.status === 'Pending' ? ['Accepted', 'Rejected'] : booking.status === 'Accepted' ? ['Provider on the way'] : booking.status === 'Provider on the way' ? ['In progress'] : booking.status === 'In progress' ? ['Completed'] : []
      : role === 'Customer' && ['Pending', 'Accepted'].includes(booking.status) ? ['Cancelled'] : [];
    return <article className="booking-row" key={booking._id}><span className="booking-service-icon"><Wrench size={18} /></span><div className="booking-main"><div className="booking-title-row"><h3>{booking.service?.name || 'Sahulat service'}</h3><StatusPill status={booking.status} /></div><p><span>{booking.trackingNumber}</span>{booking.provider?.displayName ? <> · with {booking.provider.displayName}</> : null}{booking.customer?.name ? <> · {booking.customer.name}</> : null}</p><div className="booking-meta"><span><CalendarDays size={13} /> {displayDate(booking.date)}</span><span><Clock3 size={13} /> {booking.time}</span><span>{money(booking.amount)}</span></div></div><div className="booking-actions">{role === 'Customer' && booking.status !== 'Cancelled' && booking.status !== 'Rejected' ? <button className="button button-outline button-tiny" disabled={booking.isPaid || paymentBusy === booking._id} onClick={() => onPay(booking)}>{paymentBusy === booking._id ? 'Paying…' : booking.isPaid ? 'Paid' : 'Pay'}</button> : null}{next.map((status) => <button key={status} className={`button button-tiny ${status === 'Cancelled' || status === 'Rejected' ? 'button-outline' : 'button-primary'}`} disabled={status === 'Cancelled' && booking.isPaid} onClick={() => onAction(booking, status)}>{status === 'Provider on the way' ? 'On the way' : status === 'In progress' ? 'Start job' : status === 'Completed' ? 'Complete' : status === 'Accepted' ? 'Accept' : status === 'Rejected' ? 'Decline' : status}</button>)}</div></article>;
  })}</div>;
}

function NotificationRow({ item }: { item: Notification }) {
  return <article className={`notification-row ${item.read ? '' : 'unread'}`}><span className="notification-symbol"><Bell size={15} /></span><div><h3>{item.title}</h3><p>{item.message}</p><small>{displayDate(item.createdAt)}</small></div>{!item.read && <i className="notification-unread-dot" />}</article>;
}

function ProfilePanel({ user, onSaved }: { user: User; onSaved: (user: User) => void }) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || '');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(user.profileImage || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!preview.startsWith('blob:')) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    if (!chosen) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(chosen.type)) {
      setError('Choose a JPG, PNG, or WebP image.');
      event.target.value = '';
      return;
    }
    if (chosen.size > 5 * 1024 * 1024) {
      setError('Profile photos must be smaller than 5 MB.');
      event.target.value = '';
      return;
    }
    setError('');
    setMessage('');
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      let profileImage = user.profileImage || '';
      if (file) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Could not read the selected photo.'));
          reader.onload = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('Could not read the selected photo.'));
          };
          reader.readAsDataURL(file);
        });
        const uploaded = await apiRequest<{ url: string }>('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({ file: dataUrl, fileName: file.name, purpose: 'profile' })
        });
        profileImage = uploaded.data.url;
      }
      const result = await apiRequest<User>('/api/users/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim(), phone: phone.trim(), profileImage })
      });
      onSaved(result.data);
      setFile(null);
      setPreview(result.data.profileImage || '');
      setMessage('Your profile has been updated.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="dashboard-card profile-panel">
    <div className="card-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h2>Profile & photo</h2></div><span className="profile-role-pill">{user.role}</span></div>
    <form className="profile-form" onSubmit={saveProfile}>
      <div className="profile-photo-row">
        <div className="profile-photo">{preview ? <img src={preview} alt="Profile preview" /> : <span>{name.slice(0, 1).toUpperCase()}</span>}</div>
        <div className="profile-photo-copy"><b>Add a profile photo</b><small>JPG, PNG, or WebP · up to 5 MB</small><label className="button button-outline profile-upload-button"><ImagePlus size={15} /> Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} /></label></div>
      </div>
      <div className="profile-fields">
        <label className="profile-field">Full name<input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required /></label>
        <label className="profile-field">Email address<input value={user.email} readOnly /></label>
        <label className="profile-field">Phone number<input value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} placeholder="+92 300 0000000" /></label>
      </div>
      {error ? <div className="form-alert form-alert-error" role="alert">{error}</div> : null}
      {message ? <div className="form-alert form-alert-success" role="status">{message}</div> : null}
      <div className="profile-save-row"><span><ShieldCheck size={14} /> Your photo is uploaded securely to ImageKit.</span><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'} {!saving && <ArrowRight size={15} />}</button></div>
    </form>
  </section>;
}

function WalletFundingPanel() {
  const [customers, setCustomers] = useState<ManagedCustomer[]>([]);
  const [userId, setUserId] = useState('');
  const [amount, setAmount] = useState('5000');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadCustomers = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const result = await apiRequest<ManagedCustomer[]>('/api/admin/users?role=Customer');
      const activeCustomers = result.data.filter((customer) => customer.isActive);
      setCustomers(activeCustomers);
      setUserId((current) => activeCustomers.some((customer) => customer._id === current)
        ? current
        : activeCustomers[0]?._id || '');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load customers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadCustomers(); }, [loadCustomers]);

  async function addFunds(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const result = await apiRequest<{ balance: number }>('/api/wallet/transactions', {
        method: 'POST',
        body: JSON.stringify({ type: 'deposit', userId, amount: Number(amount) })
      });
      const customer = customers.find((item) => item._id === userId);
      setMessage(`${money(Number(amount))} added to ${customer?.name || 'the customer'}’s wallet. New balance: ${money(result.data.balance)}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not add simulated funds.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="dashboard-card wallet-funding-panel">
    <div className="card-heading"><div><span className="eyebrow">SIMULATED PAYMENTS</span><h2>Add demo wallet funds</h2></div><button type="button" className="text-link" onClick={() => void loadCustomers()}>Refresh customers <ArrowRight size={15} /></button></div>
    <p className="manager-help">Add test funds to a customer wallet so they can complete a simulated booking payment. No real money is moved.</p>
    {error ? <div className="form-alert form-alert-error" role="alert">{error}</div> : null}
    {message ? <div className="form-alert form-alert-success" role="status">{message}</div> : null}
    <form className="booking-form management-form" onSubmit={addFunds}>
      <label>Customer<select value={userId} onChange={(event) => setUserId(event.target.value)} required disabled={loading || !customers.length}><option value="">{loading ? 'Loading customers…' : 'Choose a customer'}</option>{customers.map((customer) => <option value={customer._id} key={customer._id}>{customer.name} · {customer.email}</option>)}</select></label>
      <label>Amount (PKR)<input type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} required /></label>
      <button className="button button-primary management-submit" type="submit" disabled={saving || loading || !userId}>{saving ? 'Adding funds…' : 'Add simulated funds'} <ArrowRight size={15} /></button>
    </form>
  </section>;
}

function VerificationQueue({ onDecide }: { onDecide: (providerId: string, status: 'Approved' | 'Rejected') => void }) {
  const [providers, setProviders] = useState<Array<{
    _id: string;
    displayName: string;
    verificationStatus: string;
    verificationDocuments?: Array<{ fileId: string; url: string; name: string }>;
    user?: { name?: string; email?: string };
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setLoading(true);
    apiRequest<typeof providers>('/api/admin/providers?status=Pending')
      .then((result) => setProviders(result.data))
      .catch((caught) => setError(caught instanceof Error ? caught.message : 'Could not load applications.'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);
  return <section className="dashboard-card verification-panel"><div className="card-heading"><div><span className="eyebrow">TRUST & SAFETY</span><h2>Provider applications</h2></div><button className="text-link" onClick={load}>Refresh <ArrowRight size={15} /></button></div>{error ? <div className="dashboard-error">{error}</div> : null}{loading ? <div className="service-loading"><span className="loading-dot" /> Loading applications…</div> : providers.length ? <div className="booking-list">{providers.map((provider) => <article className="booking-row" key={provider._id}><span className="booking-service-icon"><ShieldCheck size={18} /></span><div className="booking-main"><h3>{provider.displayName}</h3><p>{provider.user?.name} · {provider.user?.email}</p><span className="status-pill status-requested"><i />{provider.verificationStatus}</span>{provider.verificationDocuments?.length ? <div className="provider-documents">{provider.verificationDocuments.map((document) => <a href={document.url} target="_blank" rel="noreferrer" key={document.fileId}>{document.name}</a>)}</div> : <small>No verification documents attached</small>}</div><div className="booking-actions"><button className="button button-outline button-tiny" onClick={() => onDecide(provider._id, 'Rejected')}>Reject</button><button className="button button-primary button-tiny" onClick={() => onDecide(provider._id, 'Approved')}>Approve</button></div></article>)}</div> : <EmptyState title="No pending applications" text="New provider submissions will appear here for review." />}</section>;
}

function ProviderApplicationForm({ categories, defaultName, provider, onSubmitted, categoryError }: {
  categories: CategoryOption[];
  defaultName: string;
  provider: ProviderProfile | null;
  onSubmitted: () => Promise<void>;
  categoryError: string;
}) {
  const [displayName, setDisplayName] = useState(provider?.displayName || defaultName);
  const [bio, setBio] = useState(provider?.bio || '');
  const [experience, setExperience] = useState(String(provider?.experience || 0));
  const [startingPrice, setStartingPrice] = useState(String(provider?.startingPrice || 0));
  const [skills, setSkills] = useState(provider?.skills?.join(', ') || '');
  const [area, setArea] = useState(provider?.location?.area || '');
  const [serviceCategories, setServiceCategories] = useState(provider?.serviceCategories?.map(String) || []);
  const [documents, setDocuments] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function chooseDocuments(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (files.some((file) => !allowedTypes.includes(file.type))) {
      setError('Use PDF, JPG, PNG, or WebP verification documents.');
      event.target.value = '';
      return;
    }
    if (files.some((file) => file.size > 5 * 1024 * 1024)) {
      setError('Each verification document must be smaller than 5 MB.');
      event.target.value = '';
      return;
    }
    setError('');
    setDocuments(files);
  }

  async function submitApplication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!serviceCategories.length) {
      setError('Choose at least one service category.');
      return;
    }
    if (!documents.length) {
      setError('Upload at least one verification document.');
      return;
    }
    setSaving(true);
    try {
      const documentFileIds: string[] = [];
      for (const file of documents) {
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Could not read the selected document.'));
          reader.onload = () => typeof reader.result === 'string'
            ? resolve(reader.result)
            : reject(new Error('Could not read the selected document.'));
          reader.readAsDataURL(file);
        });
        const uploaded = await apiRequest<{ fileId: string }>('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({ file: data, fileName: file.name, purpose: 'provider-document' })
        });
        documentFileIds.push(uploaded.data.fileId);
      }
      await apiRequest<ProviderProfile>('/api/providers', {
        method: 'POST',
        body: JSON.stringify({
          displayName: displayName.trim(),
          bio: bio.trim(),
          experience: Number(experience),
          startingPrice: Number(startingPrice),
          skills: skills.split(',').map((skill) => skill.trim()).filter(Boolean),
          serviceCategories,
          location: { area: area.trim() },
          documentFileIds
        })
      });
      await onSubmitted();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not submit your provider application.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="dashboard-card provider-application-panel">
    <div className="card-heading"><div><span className="eyebrow">PROVIDER ONBOARDING</span><h2>{provider ? 'Update your application' : 'Complete your provider profile'}</h2></div>{provider ? <span className="status-pill status-rejected"><i />Rejected</span> : null}</div>
    <p className="manager-help">Add your service details and upload proof of your work. An admin must verify your profile before you can publish services or availability.</p>
    {provider?.rejectionReason ? <div className="form-alert form-alert-error">Admin feedback: {provider.rejectionReason}</div> : null}
    {categoryError ? <div className="form-alert form-alert-error" role="alert">{categoryError}</div> : null}
    {error ? <div className="form-alert form-alert-error" role="alert">{error}</div> : null}
    <form className="booking-form management-form" onSubmit={submitApplication}>
      <label>Provider/business name<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} maxLength={100} required /></label>
      <label>Service area<input value={area} onChange={(event) => setArea(event.target.value)} maxLength={100} placeholder="Karachi" /></label>
      <label>Years of experience<input type="number" min="0" max="60" step="1" value={experience} onChange={(event) => setExperience(event.target.value)} /></label>
      <label>Starting price (PKR)<input type="number" min="0" step="1" value={startingPrice} onChange={(event) => setStartingPrice(event.target.value)} /></label>
      <label>Skills (comma separated)<input value={skills} onChange={(event) => setSkills(event.target.value)} maxLength={500} placeholder="Plumbing, repairs" /></label>
      <label>Service categories<select multiple required value={serviceCategories} onChange={(event) => setServiceCategories(Array.from(event.target.selectedOptions, (option) => option.value))}>{categories.map((item) => <option value={item._id} key={item._id}>{item.name}</option>)}</select></label>
      <label className="management-description">About your work<textarea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={3000} /></label>
      <label className="management-description">Verification documents<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" multiple required={!provider} onChange={chooseDocuments} /><small>Upload at least one PDF or image, up to 5 MB each. Documents are stored securely.</small></label>
      {documents.length ? <p className="manager-help management-description">{documents.map((file) => file.name).join(', ')}</p> : null}
      <button className="button button-primary management-submit" type="submit" disabled={saving || !categories.length}>{saving ? 'Uploading & submitting…' : provider ? 'Resubmit for review' : 'Submit application'} <ArrowRight size={15} /></button>
    </form>
  </section>;
}

function ServiceManager({ role, userName }: { role: 'Provider' | 'Admin'; userName: string }) {
  const isAdmin = role === 'Admin';
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [providers, setProviders] = useState<ManagedProvider[]>([]);
  const [providerProfile, setProviderProfile] = useState<ProviderProfile | null>(null);
  const [providerId, setProviderId] = useState('');
  const [name, setName] = useState('');
  const [nameUrdu, setNameUrdu] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionUrdu, setDescriptionUrdu] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('60');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const categoryResult = await apiRequest<CategoryOption[]>('/api/categories');
      setCategories(categoryResult.data);
      setCategory((current) => current || categoryResult.data[0]?._id || '');
      if (isAdmin) {
        const [serviceResult, providerResult] = await Promise.all([
          apiRequest<Service[]>('/api/services?includeInactive=true'),
          apiRequest<ManagedProvider[]>('/api/admin/providers?status=Approved')
        ]);
        setServices(serviceResult.data);
        setProviders(providerResult.data);
        const approvedProviders = providerResult.data;
        setProviderId((current) => current || approvedProviders[0]?._id || '');
      } else {
        const providerResult = await apiRequest<ProviderProfile | null>('/api/providers/me');
        setProviderProfile(providerResult.data);
        if (providerResult.data?.verificationStatus === 'Approved') {
          const serviceResult = await apiRequest<Service[]>('/api/services?mine=true');
          setServices(serviceResult.data);
        } else {
          setServices([]);
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load service management data.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => { void load(); }, [load]);

  async function createService(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await apiRequest<Service>('/api/services', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          nameUrdu: nameUrdu.trim(),
          description: description.trim(),
          descriptionUrdu: descriptionUrdu.trim(),
          category,
          price: Number(price),
          estimatedDurationMinutes: Number(duration),
          location: location.trim(),
          ...(isAdmin ? { providerId } : {})
        })
      });
      setName('');
      setNameUrdu('');
      setDescription('');
      setDescriptionUrdu('');
      setPrice('');
      setMessage('Service added to the marketplace.');
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not add the service.');
    } finally {
      setSaving(false);
    }
  }

  async function setServiceActive(service: Service) {
    setError('');
    setMessage('');
    try {
      if (isAdmin) {
        await apiRequest(`/api/services/${service._id}`, {
          method: 'PATCH',
          body: JSON.stringify({ active: !service.active })
        });
      } else {
        await apiRequest(`/api/services/${service._id}`, { method: 'DELETE' });
      }
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update this service.');
    }
  }

  if (loading) {
    return <section className="dashboard-card service-manager"><div className="service-loading"><span className="loading-dot" /> Loading service management…</div></section>;
  }

  if (!isAdmin && providerProfile?.verificationStatus !== 'Approved') {
    if (providerProfile?.verificationStatus === 'Pending') {
      return <section className="dashboard-card provider-application-status"><div className="card-heading"><div><span className="eyebrow">PROVIDER APPLICATION</span><h2>Under review</h2></div><span className="status-pill status-requested"><i />Pending</span></div><p>Your documents have been sent to Sahulat admins. You’ll receive a notification as soon as they approve or reject your application.</p></section>;
    }
    if (providerProfile?.verificationStatus === 'Suspended') {
      return <section className="dashboard-card provider-application-status"><div className="card-heading"><div><span className="eyebrow">PROVIDER ACCOUNT</span><h2>Account suspended</h2></div></div><p>Please contact Sahulat support if you think this is a mistake.</p></section>;
    }
    return <ProviderApplicationForm
      categories={categories}
      defaultName={providerProfile?.displayName || userName}
      provider={providerProfile}
      onSubmitted={load}
      categoryError={error}
    />;
  }

  return <section className="dashboard-card service-manager">
    <div className="card-heading"><div><span className="eyebrow">{isAdmin ? 'MARKETPLACE CATALOG' : 'YOUR LISTINGS'}</span><h2>{isAdmin ? 'Manage services' : 'Your services'}</h2></div><button type="button" className="text-link" onClick={() => void load()}>Refresh <ArrowRight size={15} /></button></div>
    <p className="manager-help">{isAdmin ? 'Add listings for verified providers and control which services customers can book.' : 'Add or remove services customers can book from your verified provider profile.'}</p>
    {error ? <div className="form-alert form-alert-error" role="alert">{error}</div> : null}
    {message ? <div className="form-alert form-alert-success" role="status">{message}</div> : null}
    <form className="booking-form management-form" onSubmit={createService}>
      {isAdmin ? <label>Verified provider<select value={providerId} onChange={(event) => setProviderId(event.target.value)} required><option value="">Choose provider</option>{providers.map((provider) => <option value={provider._id} key={provider._id}>{provider.displayName}</option>)}</select></label> : null}
      <label>Service name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></label>
      <label>Service name in Urdu (optional)<input value={nameUrdu} onChange={(event) => setNameUrdu(event.target.value)} maxLength={120} dir="rtl" /></label>
      <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)} required><option value="">Choose category</option>{categories.map((item) => <option value={item._id} key={item._id}>{item.name}</option>)}</select></label>
      <label>Price (PKR)<input type="number" min="0" step="1" value={price} onChange={(event) => setPrice(event.target.value)} required /></label>
      <label>Duration (minutes)<input type="number" min="1" step="1" value={duration} onChange={(event) => setDuration(event.target.value)} required /></label>
      <label>Service area<input value={location} onChange={(event) => setLocation(event.target.value)} maxLength={100} placeholder="Karachi" /></label>
      <label className="management-description">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} required /></label>
      <label className="management-description">Urdu description (optional)<textarea value={descriptionUrdu} onChange={(event) => setDescriptionUrdu(event.target.value)} maxLength={5000} dir="rtl" /></label>
      <button className="button button-primary management-submit" type="submit" disabled={saving || loading || !categories.length || (isAdmin && !providerId)}>{saving ? 'Adding…' : 'Add service'} <ArrowRight size={15} /></button>
    </form>
    <div className="card-heading manager-list-heading"><div><span className="eyebrow">CURRENT LISTINGS</span><h2>{services.length} services</h2></div></div>
    {loading ? <div className="service-loading"><span className="loading-dot" /> Loading services…</div> : services.length ? <div className="booking-list">{services.map((service) => <article className="booking-row" key={service._id}><span className="booking-service-icon"><Wrench size={17} /></span><div className="booking-main"><h3>{service.name}</h3><p>{service.provider?.displayName || service.location || 'Marketplace service'} · {money(service.price)}</p><span className={`status-pill ${service.active === false ? 'status-rejected' : 'status-completed'}`}><i />{service.active === false ? 'Inactive' : 'Active'}</span></div><div className="booking-actions"><button type="button" className="button button-outline button-tiny" onClick={() => void setServiceActive(service)}>{isAdmin && service.active === false ? 'Reactivate' : 'Deactivate'}</button></div></article>)}</div> : <EmptyState title="No services listed" text="Fill out the form above to add your first marketplace service." />}
  </section>;
}

function ProviderAvailabilityPanel() {
  const [providerProfile, setProviderProfile] = useState<ProviderProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [date, setDate] = useState('');
  const [start, setStart] = useState('10:00');
  const [end, setEnd] = useState('11:00');
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    apiRequest<ProviderProfile | null>('/api/providers/me')
      .then((result) => setProviderProfile(result.data))
      .catch((caught) => setError(caught instanceof Error ? caught.message : 'Could not load your provider profile.'))
      .finally(() => setProfileLoaded(true));
  }, []);

  useEffect(() => {
    if (!date) {
      setSlots([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<Availability[]>(`/api/providers/availability?date=${encodeURIComponent(date)}`)
      .then((result) => {
        if (active) setSlots(result.data[0]?.slots || []);
      })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : 'Could not load availability.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [date]);

  function addSlot() {
    setError('');
    if (start >= end) {
      setError('End time must be later than start time.');
      return;
    }
    if (slots.some((slot) => start < slot.end && end > slot.start)) {
      setError('This time overlaps an existing slot.');
      return;
    }
    setSlots((current) => [...current, { start, end }].sort((left, right) => left.start.localeCompare(right.start)));
  }

  async function saveAvailability(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await apiRequest<Availability>('/api/providers/availability', {
        method: 'POST',
        body: JSON.stringify({ date, slots })
      });
      setMessage('Your availability has been saved.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save availability.');
    } finally {
      setSaving(false);
    }
  }

  if (!profileLoaded) {
    return <section className="dashboard-card availability-panel"><div className="service-loading"><span className="loading-dot" /> Checking provider verification…</div></section>;
  }
  if (providerProfile?.verificationStatus !== 'Approved') {
    const status = providerProfile?.verificationStatus;
    return <section className="dashboard-card availability-panel"><div className="card-heading"><div><span className="eyebrow">BOOKING CALENDAR</span><h2>Availability is locked</h2></div>{status ? <span className="status-pill status-requested"><i />{status}</span> : null}</div><p className="manager-help">{status === 'Pending' ? 'Your provider application is waiting for admin review.' : status === 'Rejected' ? 'Update your documents and resubmit your provider application from the Services tab.' : 'Submit your provider application from the Services tab. You can publish availability after an admin approves your profile.'}</p>{error ? <div className="form-alert form-alert-error" role="alert">{error}</div> : null}</section>;
  }

  return <section className="dashboard-card availability-panel">
    <div className="card-heading"><div><span className="eyebrow">BOOKING CALENDAR</span><h2>Set your availability</h2></div></div>
    <p className="manager-help">Customers can only request a booking during the time slots you publish here. Each slot must fit the service duration.</p>
    <form className="booking-form management-form" onSubmit={saveAvailability}>
      <label>Date<input type="date" min={new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date())} value={date} onChange={(event) => { setDate(event.target.value); setMessage(''); }} required /></label>
      <label>Start time<input type="time" value={start} onChange={(event) => setStart(event.target.value)} required /></label>
      <label>End time<input type="time" value={end} onChange={(event) => setEnd(event.target.value)} required /></label>
      <button type="button" className="button button-outline" onClick={addSlot} disabled={!date || loading}>Add time slot</button>
      <div className="availability-slot-list">{slots.length ? slots.map((slot) => <span className="availability-slot" key={`${slot.start}-${slot.end}`}>{slot.start} – {slot.end}<button type="button" aria-label={`Remove ${slot.start} slot`} onClick={() => setSlots((current) => current.filter((item) => item !== slot))}><X size={13} /></button></span>) : <span className="manager-help">{loading ? 'Loading saved slots…' : 'No slots added for this date.'}</span>}</div>
      <button type="submit" className="button button-primary management-submit" disabled={!date || saving || loading}>{saving ? 'Saving…' : 'Save availability'} <Check size={15} /></button>
    </form>
    {error ? <div className="form-alert form-alert-error" role="alert">{error}</div> : null}
    {message ? <div className="form-alert form-alert-success" role="status">{message}</div> : null}
  </section>;
}
