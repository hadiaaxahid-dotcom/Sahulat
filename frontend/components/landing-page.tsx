'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Activity, ArrowRight, BadgeCheck, BookOpen, BriefcaseBusiness, Check, ChevronDown, Clock3,
  Droplets, HeartHandshake, House, Menu, Search, ShieldCheck, Sparkles, Star, Wrench, X, Zap
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import GsapReveal from './gsap-reveal';
import ThemeToggle from './theme-toggle';

gsap.registerPlugin(ScrollTrigger, useGSAP);

type ServiceCard = {
  _id: string;
  name: string;
  nameUrdu?: string;
  description: string;
  descriptionUrdu?: string;
  price: number;
  location?: string;
  provider?: { displayName?: string; averageRating?: number; verificationStatus?: string };
};

const categories = [
  { icon: House, color: 'mint' },
  { icon: Activity, color: 'blue' },
  { icon: BookOpen, color: 'lavender' },
  { icon: HeartHandshake, color: 'peach' }
];

const translations = {
  en: {
    navServices: 'Services', navHow: 'How it works', navWhy: 'Why Sahulat', navProvider: 'Become a provider',
    openMenu: 'Open menu', closeMenu: 'Close menu', searchAction: 'Search', artLabel: 'Sahulat services illustration',
    signIn: 'Sign in', dashboard: 'Dashboard', openWorkspace: 'Open workspace', getStarted: 'Get started',
    heroKicker: 'Your neighbourhood, taken care of',
    heroTitle: ['Everyday services.', 'One smart platform.'],
    heroDescription: 'Book trusted local professionals, manage your services, and simplify everyday life with Sahulat.',
    explore: 'Explore services', becomeProvider: 'Become a provider', searchLabel: 'Search services',
    searchPlaceholder: 'What do you need help with?', location: 'Pakistan',
    trustTitle: 'Good help. Close to home.', trustDescription: 'Built for everyday life in Pakistan',
    illustration: ['Verified professionals', 'Trusted in your area', 'On your schedule', 'Book in a few taps', 'Care you can count on', 'Local people. Real reviews.', 'help, made human'],
    sectionEyebrow: 'ONE PLACE, MANY WAYS TO HELP', sectionTitle: ['A little help goes', 'a long way.'],
    sectionDescription: 'From the things that need fixing to the people who make life easier, find everyday support that feels close to home.',
    categories: [
      { title: 'Home care', subtitle: 'Cleaning, repairs & more' },
      { title: 'Health', subtitle: 'Care that comes to you' },
      { title: 'Learning', subtitle: 'Tutors for every age' },
      { title: 'Everyday help', subtitle: 'Life, made a little easier' }
    ],
    community: 'FROM YOUR COMMUNITY', popular: 'Popular near you', exploreAll: 'Explore all services',
    verified: 'Verified', newProvider: 'New', local: 'Local',
    serviceError: 'Services are temporarily unavailable. Please try again later.',
    noMatch: 'No listed services match', noMatchHint: 'Try another search.',
    noServices: 'No services are listed yet. Check back soon.', loadingServices: 'Finding available services near you…',
    howEyebrow: 'SIMPLE BY DESIGN', howTitle: ['Help is closer than', 'you think.'],
    howDescription: 'Three thoughtful steps from “I need help” to “all sorted.”',
    steps: [
      { title: 'Find your fit', description: 'Explore services and local professionals verified by Sahulat.' },
      { title: 'Choose your time', description: 'Pick a time that works for you and share a few helpful details.' },
      { title: 'Feel the difference', description: 'Follow every update, pay securely with your wallet, and relax.' }
    ],
    valuesEyebrow: 'CARE, WITH A LITTLE MORE CARE', valuesTitle: ['More than a booking.', 'A better feeling.'],
    valuesDescription: 'Every interaction is built around trust, clarity, and the kind of help that makes your day lighter.',
    valuesButton: 'Find your Sahulat',
    values: [
      { title: 'People you can trust', description: 'Provider applications are reviewed before their verified profile appears.' },
      { title: 'Every detail, in one place', description: 'Bookings, updates, and payments stay together from start to finish.' },
      { title: 'Made for your neighbourhood', description: 'Discover local services and people who know your area.' }
    ],
    providerEyebrow: 'GOOD WORK DESERVES TO BE FOUND',
    providerTitle: ['Your skills make', 'a difference here.'],
    providerDescription: 'Join a growing community of local professionals and meet customers looking for the work you do best.',
    joinProvider: 'Join as a provider', verifiedProfile: 'Verified profile', trustStarts: 'Trust starts here',
    buildReputation: 'Build your reputation', workSpeaks: 'Let your work speak',
    quote: 'Good help shouldn’t feel hard to find.', quoteCaption: 'A simpler day starts here',
    footerTagline: 'Everyday services, with a little more care.',
    discover: 'Discover', joinUs: 'Join us', yourAccount: 'Your account',
    createAccount: 'Create an account', demoRoles: 'Demo roles', contact: 'Get in touch',
    footerCopyright: 'A little help, a lot of heart.', footerMadeFor: 'Made for everyday life in Pakistan'
  },
  ur: {
    navServices: 'سہولیات', navHow: 'طریقہ کار', navWhy: 'سہولت کیوں؟', navProvider: 'سروس فراہم کریں',
    openMenu: 'مینو کھولیں', closeMenu: 'مینو بند کریں', searchAction: 'تلاش کریں', artLabel: 'سہولت کی خدمات کی تصویر',
    signIn: 'سائن اِن', dashboard: 'ڈیش بورڈ', openWorkspace: 'ورک اسپیس کھولیں', getStarted: 'شروع کریں',
    heroKicker: 'آپ کے محلے کی سہولت، آپ کی خدمت میں',
    heroTitle: ['روزمرہ کی سہولیات۔', 'ایک ہی سمارٹ پلیٹ فارم۔'],
    heroDescription: 'قابلِ اعتماد مقامی ماہرین بُک کریں، اپنی خدمات منظم کریں اور سہولت سے روزمرہ زندگی گزاریں۔',
    explore: 'سہولیات دیکھیں', becomeProvider: 'سروس فراہم کریں', searchLabel: 'سہولیات تلاش کریں',
    searchPlaceholder: 'آپ کو کس کام میں مدد چاہیے؟', location: 'پاکستان',
    trustTitle: 'قابلِ اعتماد مدد، آپ کے قریب۔', trustDescription: 'پاکستانی روزمرہ زندگی کے لیے بنایا گیا',
    illustration: ['تصدیق شدہ ماہرین', 'آپ کے علاقے میں قابلِ اعتماد', 'آپ کے وقت کے مطابق', 'چند کلکس میں بُک کریں', 'ایسی خدمت جس پر بھروسا ہو', 'مقامی لوگ، حقیقی جائزے', 'مدد، انسانیت کے ساتھ'],
    sectionEyebrow: 'ایک جگہ، مدد کے کئی طریقے', sectionTitle: ['تھوڑی سی مدد', 'بڑی آسانی لاتی ہے۔'],
    sectionDescription: 'گھر کی مرمت سے لے کر زندگی آسان بنانے والے ماہرین تک، اپنے قریب روزمرہ مدد تلاش کریں۔',
    categories: [
      { title: 'گھر کی دیکھ بھال', subtitle: 'صفائی، مرمت اور مزید' },
      { title: 'صحت', subtitle: 'گھر بیٹھے صحت کی سہولت' },
      { title: 'تعلیم', subtitle: 'ہر عمر کے لیے ٹیوٹرز' },
      { title: 'روزمرہ کی مدد', subtitle: 'زندگی کو تھوڑا آسان بنائیں' }
    ],
    community: 'آپ کے علاقے کی سہولیات', popular: 'قریب کی مقبول سہولیات', exploreAll: 'تمام سہولیات دیکھیں',
    verified: 'تصدیق شدہ', newProvider: 'نیا', local: 'مقامی',
    serviceError: 'سہولیات عارضی طور پر دستیاب نہیں۔ براہِ کرم کچھ دیر بعد دوبارہ کوشش کریں۔',
    noMatch: 'تلاش سے کوئی سہولت نہیں ملی', noMatchHint: 'کوئی اور لفظ تلاش کریں۔',
    noServices: 'ابھی کوئی سہولت درج نہیں۔ جلد دوبارہ دیکھیں۔', loadingServices: 'آپ کے قریب سہولیات تلاش کی جا رہی ہیں…',
    howEyebrow: 'سادہ اور آسان', howTitle: ['مدد آپ کی سوچ سے بھی', 'زیادہ قریب ہے۔'],
    howDescription: '“مجھے مدد چاہیے” سے “کام ہوگیا” تک صرف تین آسان مراحل۔',
    steps: [
      { title: 'اپنی ضرورت چنیں', description: 'سہولیات دیکھیں اور سہولت سے تصدیق شدہ مقامی ماہرین تلاش کریں۔' },
      { title: 'اپنا وقت منتخب کریں', description: 'اپنے لیے مناسب وقت چنیں اور ضروری تفصیل فراہم کریں۔' },
      { title: 'سکون محسوس کریں', description: 'ہر اپ ڈیٹ دیکھیں، والٹ سے محفوظ ادائیگی کریں اور مطمئن رہیں۔' }
    ],
    valuesEyebrow: 'مزید خیال، مزید سہولت', valuesTitle: ['صرف ایک بُکنگ نہیں۔', 'ایک بہتر احساس۔'],
    valuesDescription: 'ہر مرحلہ اعتماد، وضاحت اور ایسے تعاون کو سامنے رکھ کر بنایا گیا ہے جو آپ کا دن آسان بنائے۔',
    valuesButton: 'اپنی سہولت تلاش کریں',
    values: [
      { title: 'قابلِ اعتماد ماہرین', description: 'تصدیق شدہ پروفائل دکھانے سے پہلے ہر فراہم کنندہ کی درخواست کا جائزہ لیا جاتا ہے۔' },
      { title: 'ہر تفصیل، ایک جگہ', description: 'بُکنگ، اپ ڈیٹس اور ادائیگیاں ابتدا سے تکمیل تک ایک جگہ رہتی ہیں۔' },
      { title: 'آپ کے محلے کے لیے', description: 'اپنے علاقے کی مقامی سہولیات اور ماہرین دریافت کریں۔' }
    ],
    providerEyebrow: 'اچھے کام کو پہچان ملنی چاہیے',
    providerTitle: ['آپ کی مہارت یہاں', 'فرق پیدا کرتی ہے۔'],
    providerDescription: 'مقامی ماہرین کی بڑھتی ہوئی برادری میں شامل ہوں اور اپنا کام ڈھونڈنے والے صارفین سے ملیں۔',
    joinProvider: 'سروس فراہم کرنے کے لیے شامل ہوں', verifiedProfile: 'تصدیق شدہ پروفائل', trustStarts: 'اعتماد کی پہلی سیڑھی',
    buildReputation: 'اپنی ساکھ بنائیں', workSpeaks: 'آپ کا کام خود بولے',
    quote: 'اچھی مدد ملنا مشکل نہیں ہونا چاہیے۔', quoteCaption: 'آسان دن کا آغاز یہاں سے',
    footerTagline: 'روزمرہ کی سہولیات، تھوڑی سی مزید توجہ کے ساتھ۔',
    discover: 'دریافت کریں', joinUs: 'ہمارے ساتھ شامل ہوں', yourAccount: 'آپ کا اکاؤنٹ',
    createAccount: 'اکاؤنٹ بنائیں', demoRoles: 'ڈیمو اکاؤنٹس', contact: 'رابطہ کریں',
    footerCopyright: 'تھوڑی سی مدد، بہت سا خیال۔', footerMadeFor: 'پاکستانی روزمرہ زندگی کے لیے'
  }
} as const;

export default function LandingPage() {
  const root = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'ur'>('en');
  const [services, setServices] = useState<ServiceCard[]>([]);
  const [serviceError, setServiceError] = useState('');
  const [servicesLoaded, setServicesLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [hasSession, setHasSession] = useState(false);
  const isUrdu = language === 'ur';
  const copy = translations[language];

  useEffect(() => {
    if (window.localStorage.getItem('sahulat-language') === 'ur') setLanguage('ur');
  }, []);

  function toggleLanguage() {
    const nextLanguage = isUrdu ? 'en' : 'ur';
    window.localStorage.setItem('sahulat-language', nextLanguage);
    setLanguage(nextLanguage);
  }

  const loadServices = useCallback(() => {
    setServiceError('');
    setServicesLoaded(false);
    apiRequest<ServiceCard[]>('/api/services?limit=3')
      .then((result) => setServices(result.data))
      .catch(() => setServiceError('Services are temporarily unavailable. Please try again later.'))
      .finally(() => setServicesLoaded(true));
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) {
          setHasSession(false);
          return;
        }
        const result = await response.json();
        setHasSession(Boolean(result.success && result.data));
      })
      .catch(() => setHasSession(false));
  }, []);

  useGSAP(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
    intro
      .fromTo('.hero-kicker', { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55 })
      .fromTo('.hero-word', { yPercent: 110, autoAlpha: 0 }, {
        yPercent: 0, autoAlpha: 1, duration: 0.75, stagger: 0.09
      }, '-=0.25')
      .fromTo('.hero-copy, .hero-actions, .hero-search', { y: 20, autoAlpha: 0 }, {
        y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.12
      }, '-=0.25')
      .fromTo('.hero-art', { x: 32, scale: 0.96, autoAlpha: 0 }, {
        x: 0, scale: 1, autoAlpha: 1, duration: 0.8
      }, '-=0.55');
    gsap.to('.float-orb', {
      y: -11, duration: 2.4, yoyo: true, repeat: -1, ease: 'sine.inOut', stagger: 0.4
    });
    gsap.utils.toArray<HTMLElement>('.reveal-card').forEach((card, index) => {
      gsap.fromTo(card, { y: 22, autoAlpha: 0 }, {
        y: 0, autoAlpha: 1, duration: 0.55, delay: (index % 4) * 0.07,
        scrollTrigger: { trigger: card, start: 'top 90%', once: true }
      });
    });
  }, { scope: root });

  const visibleServices = services.filter((service) =>
    `${service.name} ${service.description} ${service.location || ''}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main ref={root} lang={language} dir={isUrdu ? 'rtl' : 'ltr'}>
      <header className="site-header">
        <div className="nav-wrap">
          <Link className="brand" href="/" aria-label="Sahulat home">
            <span className="brand-mark"><Sparkles size={20} /></span>
            <span>sahulat<span className="brand-period">.</span></span>
          </Link>
          <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`}>
            <a href="#services" onClick={() => setMenuOpen(false)}>{copy.navServices}</a>
            <a href="#how-it-works" onClick={() => setMenuOpen(false)}>{copy.navHow}</a>
            <a href="#why-sahulat" onClick={() => setMenuOpen(false)}>{copy.navWhy}</a>
            <a href="#provider" onClick={() => setMenuOpen(false)}>{copy.navProvider}</a>
            <div className="mobile-nav-actions">
              <button className="language-toggle" onClick={toggleLanguage} aria-label="Switch language">اردو / EN</button>
              <ThemeToggle />
              <Link className="button button-dark" href={hasSession ? '/dashboard' : '/login'}>{hasSession ? copy.dashboard : copy.signIn}</Link>
            </div>
          </nav>
          <div className="desktop-nav-actions">
            <button className="language-toggle" onClick={toggleLanguage} aria-label="Switch language">اردو / EN</button>
            <ThemeToggle />
            <Link className="nav-login" href={hasSession ? '/dashboard' : '/login'}>{hasSession ? copy.dashboard : copy.signIn}</Link>
            <Link className="button button-dark button-small" href={hasSession ? '/dashboard' : '/register'}>{hasSession ? copy.openWorkspace : copy.getStarted} <ArrowRight size={15} /></Link>
          </div>
          <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? copy.closeMenu : copy.openMenu}>
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      <section className="hero-section">
        <div className="hero-glow hero-glow-a" />
        <div className="hero-glow hero-glow-b" />
        <div className="hero-layout page-width">
          <div className="hero-content">
            <div className="hero-kicker"><span className="live-dot" /> {copy.heroKicker}</div>
            <h1>
              <span className="headline-line"><span className="hero-word">{copy.heroTitle[0]}</span></span>
              <span className="headline-line headline-accent"><span className="hero-word">{copy.heroTitle[1]}</span></span>
            </h1>
            <p className="hero-copy">{copy.heroDescription}</p>
            <div className="hero-actions">
              <Link href={hasSession ? '/dashboard' : '/login'} className="button button-primary">{copy.explore} <ArrowRight size={17} /></Link>
              <Link href="/register?role=Provider" className="button button-outline">{copy.becomeProvider}</Link>
            </div>
            <form className="hero-search" onSubmit={submitSearch}>
              <Search size={19} />
              <input aria-label={copy.searchLabel} placeholder={copy.searchPlaceholder} value={search} onChange={(event) => setSearch(event.target.value)} />
              <span className="search-divider" />
              <span className="search-location">{copy.location}</span>
              <button aria-label={copy.searchAction} type="submit"><ArrowRight size={18} /></button>
            </form>
            <div className="hero-trust">
              <div className="trust-avatars" aria-hidden="true"><span>F</span><span>A</span><span>S</span><span>+</span></div>
              <div><strong>{copy.trustTitle}</strong><span>{copy.trustDescription}</span></div>
            </div>
          </div>
          <div className="hero-art" aria-label={copy.artLabel}>
            <div className="art-ring art-ring-one" /><div className="art-ring art-ring-two" />
            <div className="art-center"><span className="art-spark"><Sparkles size={30} /></span><span className="art-word">sahulat</span><span className="art-tagline">{copy.illustration[6]}</span></div>
            <div className="float-card float-card-top float-orb"><span className="float-icon float-green"><Check size={17} /></span><span><b>{copy.illustration[0]}</b><small>{copy.illustration[1]}</small></span><BadgeCheck size={17} className="verified-mini" /></div>
            <div className="float-card float-card-left float-orb"><span className="float-icon float-purple"><Clock3 size={17} /></span><span><b>{copy.illustration[2]}</b><small>{copy.illustration[3]}</small></span></div>
            <div className="float-card float-card-bottom float-orb"><span className="float-icon float-blue"><Star size={16} fill="currentColor" /></span><span><b>{copy.illustration[4]}</b><small>{copy.illustration[5]}</small></span></div>
            <span className="art-doodle doodle-one"><Sparkles size={20} /></span><span className="art-doodle doodle-two"><span /></span>
          </div>
        </div>
        <div className="hero-bottom page-width"><span>{isUrdu ? 'آپ کی روزمرہ زندگی کے لیے' : 'MADE FOR YOUR EVERYDAY'}</span><span className="hero-bottom-line" /><span>{isUrdu ? 'مقامی سہولت، آپ کے قریب' : 'LOCAL CARE, A LITTLE CLOSER'}</span></div>
      </section>

      <section id="services" className="section section-white">
        <div className="page-width">
          <div className="section-heading">
            <div><span className="eyebrow">{copy.sectionEyebrow}</span><h2>{copy.sectionTitle[0]}<br />{copy.sectionTitle[1]}</h2></div>
            <p>{copy.sectionDescription}</p>
          </div>
          <div className="category-grid">
            {categories.map(({ icon: Icon, color }, index) => (
              <Link href={hasSession ? '/dashboard' : '/login'} className={`category-card reveal-card ${color}`} key={copy.categories[index].title}>
                <span className="category-icon"><Icon size={22} strokeWidth={1.8} /></span>
                <span className="category-title">{copy.categories[index].title}</span><span className="category-subtitle">{copy.categories[index].subtitle}</span>
                <ArrowRight className="category-arrow" size={18} />
              </Link>
            ))}
          </div>
          <div className="service-list-header"><div><span className="eyebrow">{copy.community}</span><h3>{copy.popular}</h3></div><Link href={hasSession ? '/dashboard' : '/login'} className="text-link">{copy.exploreAll} <ArrowRight size={16} /></Link></div>
          {serviceError ? <p className="inline-notice">{isUrdu ? copy.serviceError : serviceError} <button className="text-link" onClick={loadServices}>{isUrdu ? 'دوبارہ کوشش کریں' : 'Retry'}</button></p> : null}
          {services.length ? (
            visibleServices.length ? <div className="popular-grid">
              {              visibleServices.map((service) => (
                <article className="popular-card reveal-card" key={service._id}>
                  <div className="popular-top"><span className="popular-icon"><Wrench size={20} /></span><span className="verified-pill"><BadgeCheck size={14} /> {copy.verified}</span></div>
                  <h4>{isUrdu ? service.nameUrdu || service.name : service.name}</h4><p>{isUrdu ? service.descriptionUrdu || service.description : service.description}</p>
                  <div className="popular-meta"><span><Star size={14} fill="currentColor" /> {service.provider?.averageRating?.toFixed(1) || copy.newProvider}</span><span>{service.location || copy.local}</span></div>
                  <div className="popular-bottom"><strong dir="ltr">PKR {service.price.toLocaleString()}</strong><Link href={hasSession ? '/dashboard' : '/login'} aria-label={`${copy.explore}: ${service.name}`}><ArrowRight size={18} /></Link></div>
                </article>
              ))}
            </div> : <div className="service-loading">{copy.noMatch} “{search}”. {copy.noMatchHint}</div>
          ) : servicesLoaded ? <div className="service-loading">{serviceError ? copy.serviceError : copy.noServices}</div> : <div className="service-loading"><span className="loading-dot" /> {copy.loadingServices}</div>}
        </div>
      </section>

      <section id="how-it-works" className="section how-section">
        <div className="page-width">
          <div className="section-heading section-heading-center"><span className="eyebrow">{copy.howEyebrow}</span><h2>{copy.howTitle[0]}<br />{copy.howTitle[1]}</h2><p>{copy.howDescription}</p></div>
          <div className="steps-grid">
            {copy.steps.map((step, index) => <GsapReveal className="step-card" key={step.title}><span className="step-number">0{index + 1}</span><span className={`step-icon ${['step-icon-mint', 'step-icon-lavender', 'step-icon-peach'][index]}`} >{[<Search size={21} key="search" />, <Clock3 size={21} key="clock" />, <Check size={21} key="check" />][index]}</span><h3>{step.title}</h3><p>{step.description}</p>{index < 2 ? <span className="step-line" /> : null}</GsapReveal>)}
          </div>
        </div>
      </section>

      <section id="why-sahulat" className="section values-section">
        <div className="page-width values-layout">
          <div className="values-copy"><span className="eyebrow">{copy.valuesEyebrow}</span><h2>{copy.valuesTitle[0]}<br /><span>{copy.valuesTitle[1]}</span></h2><p>{copy.valuesDescription}</p><Link className="button button-dark" href="/register">{copy.valuesButton} <ArrowRight size={17} /></Link></div>
          <div className="values-list">
            {copy.values.map((value, index) => <GsapReveal className="value-row" key={value.title}><span className={`value-icon ${['mint', 'lilac', 'blue'][index]}`}>{[<ShieldCheck size={22} key="shield" />, <Zap size={21} key="zap" />, <Droplets size={21} key="drops" />][index]}</span><div><h3>{value.title}</h3><p>{value.description}</p></div><span className="value-check"><Check size={15} /></span></GsapReveal>)}
          </div>
        </div>
      </section>

      <section id="provider" className="provider-banner page-width">
        <div className="provider-banner-copy"><span className="eyebrow">{copy.providerEyebrow}</span><h2>{copy.providerTitle[0]}<br />{copy.providerTitle[1]}</h2><p>{copy.providerDescription}</p><Link href="/register?role=Provider" className="button button-light">{copy.joinProvider} <ArrowRight size={17} /></Link></div>
        <div className="provider-graphic"><div className="provider-graphic-circle"><BriefcaseBusiness size={54} strokeWidth={1.3} /></div><div className="provider-note"><BadgeCheck size={17} /><span><b>{copy.verifiedProfile}</b><small>{copy.trustStarts}</small></span></div><div className="provider-note second"><Star size={17} fill="currentColor" /><span><b>{copy.buildReputation}</b><small>{copy.workSpeaks}</small></span></div></div>
      </section>

      <section className="quote-section">
        <div className="page-width quote-inner"><span className="quote-mark">“</span><blockquote>{copy.quote}</blockquote><div className="quote-caption"><span className="quote-line" /> {copy.quoteCaption} <span className="quote-line" /></div></div>
      </section>

      <footer className="site-footer">
        <div className="page-width footer-main">
          <div className="footer-brand"><Link className="brand brand-light" href="/"><span className="brand-mark"><Sparkles size={20} /></span><span>sahulat<span className="brand-period">.</span></span></Link><p>{copy.footerTagline}</p></div>
          <div className="footer-links"><div><b>{copy.discover}</b><a href="#services">{copy.navServices}</a><a href="#how-it-works">{copy.navHow}</a><a href="#why-sahulat">{copy.navWhy}</a></div><div><b>{copy.joinUs}</b><Link href="/register">{copy.createAccount}</Link><Link href="/register?role=Provider">{copy.navProvider}</Link><Link href="/login">{copy.demoRoles}</Link></div><div><b>{copy.yourAccount}</b><Link href="/login">{copy.signIn}</Link><Link href="/dashboard">{copy.dashboard}</Link><a href="#provider">{copy.contact}</a></div></div>
        </div>
        <div className="page-width footer-bottom"><span>© {new Date().getFullYear()} Sahulat. {copy.footerCopyright}</span><span>{copy.footerMadeFor} <ChevronDown size={14} /></span></div>
      </footer>
    </main>
  );
}
