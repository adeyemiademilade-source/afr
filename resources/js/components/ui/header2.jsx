import React, { useState, useEffect } from 'react';
import { 
  Phone, 
  ChevronDown, 
  Menu, 
  X, 
  Search, 
  Briefcase, 
  Layers, 
  Globe, 
  FileText, 
  ShieldCheck, 
  Building,
  ArrowRight,
  Calculator,
  DollarSign,
  Palette
} from 'lucide-react';
import Logo from '../../../assets/img/logo.jpg';
import LoanImg from '../../../assets/img/loan-bg.jpg';

export default function Navigation() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeMobileSubmenu, setActiveMobileSubmenu] = useState(null);
  const [scrolled, setScrolled] = useState(false);

  // Prevent background scrolling when full-screen drawer is active
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 40) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const toggleMobileSubmenu = (menu) => {
    setActiveMobileSubmenu(activeMobileSubmenu === menu ? null : menu);
  };

  const aboutInfo = [
    { name: 'About Us', desc: 'Ideal for tech startups requiring essential online registration.' },
    { name: 'Compliances and Regulations', desc: 'Includes registered office and service address protection.' },
    { name: 'Terms of Service', desc: 'Full corporate set up including VAT and business banking.' },
    { name: 'International Expansion', desc: 'Optimized for international business founders.' },
    { name: 'Our Team', desc: 'Optimized for international business founders.' },
  ];
  const formationPackages = [
    { name: 'Digital Package', desc: 'Ideal for tech startups requiring essential online registration.', price: '£12.99' },
    { name: 'Privacy Package', desc: 'Includes registered office and service address protection.', price: '£34.99' },
    { name: 'All-Inclusive Package', desc: 'Full corporate set up including VAT and business banking.', price: '£89.99' },
    { name: 'Non-Nigeria Residents Package', desc: 'Optimized for international business founders.', price: '£124.99' },
  ];

  // Expanded Services Mapping (Secretarial, Accountancy, Banking, and Business Branding)
  const additionalServices = [
    { name: 'Registered Office Address', icon: Building, group: 'Address Services' },
    { name: 'Director Address Protection', icon: ShieldCheck, group: 'Address Services' },
    { name: 'VAT & PAYE Registration', icon: FileText, group: 'Taxation' },
    { name: 'Confirmation Statement Filing', icon: Layers, group: 'Secretarial Services' },
    { name: 'Company Secretary Service', icon: Layers, group: 'Secretarial Services' },
    { name: 'Annual Accountancy & Tax Return', icon: Calculator, group: 'Accountancy' },
    { name: 'Bookkeeping & VAT Filing', icon: Calculator, group: 'Accountancy' },
    { name: 'Business Bank Account Setup', icon: DollarSign, group: 'Banking Services' },
    { name: 'Merchant Accounts & PDQ', icon: Briefcase, group: 'Banking Services' },
    { name: 'Logo Design & Branding Kit', icon: Palette, group: 'Business Branding' },
    { name: 'Domain & Corporate Email Setup', icon: Globe, group: 'Business Branding' },
    { name: 'International Expansion Support', icon: Globe, group: 'Global Setup' },
  ];

  return (
    <header className="w-full font-sans bg-white border-b border-[#0A1F1C]/10 text-slate-800">
      
      {/* 1. TOP UTILITY BAR */}
      <div className="bg-slate-900 sticky  text-slate-300 text-xs py-2 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex justify-between items-center ">
          <div className="flex items-center space-x-4">
            <a href="tel:02071128684" className="flex items-center space-x-1.5 hover:text-blue-400 transition-colors">
              <Phone size={13} className="text-blue-400" />
              <span className="font-semibold tracking-wide">0207 112 8684</span>
            </a>
            <span className="hidden md:inline text-slate-500">|</span>
            <span className="hidden md:inline text-slate-400">Mon - Fri: 9:00 AM - 6:00 PM GMT</span>
          </div>
          
          <div className="flex items-center space-x-5">
            <a href="#resources" className="hover:text-white transition-colors hidden sm:inline">Free Resources</a>            
            <a href="#login" className="text-slate-200 hover:text-blue-400 font-medium transition-colors">Login</a>
            <a href="#register" className="bg-blue-500 hover:bg-blue-600 text-slate-950 font-bold px-3 py-1 rounded transition-all shadow-sm">
              Register
            </a>
          </div>
        </div>
      </div>

      {/* 2. MAIN NAVIGATION */}
      <div className={`w-full bg-white/90 backdrop-blur-sm z-40 transition-all duration-200 ${scrolled ? 'fixed top-0 shadow-md border-b-0' : 'relative border-b border-slate-100'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex justify-between items-center">
          
          {/* Brand Logo */}
          <div className="shrink-0 flex items-center">
            <a href="#" className="flex items-center space-x-2">
              <img src={Logo} className="w-24 " />              
            </a>
          </div>

          {/* Desktop Links & Mega Menus */}
          <nav className="hidden lg:flex items-center space-x-1 h-full">
            
            {/* Formation Packages Dropdown */}
            <div className="relative group h-full flex items-center">
              <button className="flex items-center space-x-1 px-4 py-2 text-sm font-semibold text-slate-700 hover:text-blue-600 transition-colors rounded-md group-hover:bg-slate-50">
                <span>About Us</span>
                <ChevronDown size={16} className="transform group-hover:rotate-180 transition-transform duration-200 text-slate-400" />
              </button>
              


              <div className="absolute  -translate-x-1/4 top-full w-200 bg-white border border-slate-100 shadow-2xl rounded-b-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 flex p-6 gap-4 z-50">
                <img src={LoanImg} className="max-w-60 h-fit rounded-lg" />
                <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                  <div className="col-span-2 pb-2 border-b border-slate-100">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">DAS Formations</h3>
                  </div>
                  {aboutInfo.map((pkgx, idxx) => (
                    <a key={idxx} href={`#${pkgx.name.toLowerCase().replace(/\s+/g, '-')}`} className="p-3 rounded-lg hover:bg-slate-50 transition-colors group/item flex flex-col justify-between border border-transparent hover:border-slate-100">
                      <div>
                        <div className="flex-col justify-between items-center mb-1">
                          <span className="font-bold text-slate-900 group-hover/item:text-blue-600 transition-colors">{pkgx.name}</span>                        
                        </div>
                        <p className="text-xs text-slate-500 leading-relaxed">{pkgx.desc}</p>
                      </div>
                    </a>
                  ))}
                  <div className="col-span-2 bg-slate-50 -mx-6 -mb-6 p-4 rounded-b-xl flex justify-between items-center text-xs">
                    <span className="text-slate-600"></span>
                    <a href="#compare" className="text-blue-600 font-bold flex items-center space-x-1 hover:underline">
                      <span>Other Business Solutions</span>
                      <ArrowRight size={14} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Formation Packages Dropdown */}
            <div className="relative group h-full flex items-center">
              <button className="flex items-center space-x-1 px-4 py-2 text-sm font-semibold text-slate-700 hover:text-blue-600 transition-colors rounded-md group-hover:bg-slate-50">
                <span>Packages</span>
                <ChevronDown size={16} className="transform group-hover:rotate-180 transition-transform duration-200 text-slate-400" />
              </button>

              <div className="absolute  -translate-x-1/4 -left-50 top-full w-230 bg-white border border-slate-100 shadow-2xl rounded-b-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 flex p-6 gap-4 z-50">
                <img src={LoanImg} className="max-w-60 h-fit rounded-lg" />
                <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                  <div className="col-span-2 pb-2 border-b border-slate-100">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Business Packages</h3>
                  </div>
                  {formationPackages.map((pkg, idx) => (
                    <a key={idx} href={`#${pkg.name.toLowerCase().replace(/\s+/g, '-')}`} className="p-3 rounded-lg hover:bg-slate-50 transition-colors group/item flex flex-col justify-between border border-transparent hover:border-slate-100">
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-slate-900 group-hover/item:text-blue-600 transition-colors">{pkg.name}</span>
                          <span className="text-xs font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">{pkg.price}</span>
                        </div>
                        <p className="text-xs text-slate-500 leading-relaxed">{pkg.desc}</p>
                      </div>
                    </a>
                  ))}
                  <div className="col-span-2 bg-slate-50 -mx-6 -mb-6 p-4 rounded-b-xl flex justify-between items-center text-xs">
                    <span className="text-slate-600">Unsure which package suits your business needs?</span>
                    <a href="#compare" className="text-blue-600 font-bold flex items-center space-x-1 hover:underline">
                      <span>Compare All Packages</span>
                      <ArrowRight size={14} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Business Services Mega-Dropdown (Configured as 3 columns for density) */}
            <div className="relative group h-full flex items-center">
              <button className="flex items-center space-x-1 px-4 py-2 text-sm font-semibold text-slate-700 hover:text-blue-600 transition-colors rounded-md group-hover:bg-slate-50">
                <span>Business Services</span>
                <ChevronDown size={16} className="transform group-hover:rotate-180 transition-transform duration-200 text-slate-400" />
              </button>
              
              <div className="absolute -left-80 top-full w-205 bg-white border border-slate-100 shadow-2xl rounded-b-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 p-6 z-50">
                <div className="pb-2 border-b border-slate-100 mb-4">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Corporate & Compliance Solutions</h3>
                </div>
                <div className="grid grid-cols-3 gap-x-4 gap-y-3">
                  {additionalServices.map((service, idx) => {
                    const IconComponent = service.icon;
                    return (
                      <a key={idx} href={`#${service.name.toLowerCase().replace(/\s+/g, '-')}`} className="flex items-start space-x-2.5 p-2 rounded-lg hover:bg-slate-50 transition-all group/srv">
                        <div className="p-1.5 bg-slate-100 rounded-md text-slate-600 group-hover/srv:bg-blue-50 group-hover/srv:text-blue-600 transition-colors shrink-0">
                          <IconComponent size={16} />
                        </div>
                        <div>
                          <span className="block text-xs font-bold text-slate-800 group-hover/srv:text-blue-600 transition-colors leading-snug">{service.name}</span>
                          <span className="block text-[9px] text-slate-400 font-medium tracking-wide mt-0.5 uppercase">{service.group}</span>
                        </div>
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>

            <a href="#how-it-works" className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-blue-600 transition-colors">How it Works</a>
            <a href="#pricing" className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-blue-600 transition-colors">Pricing</a>
            <a href="#contact" className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-blue-600 transition-colors">Contact</a>
          </nav>

          {/* Quick Search Action Bar */}
          <div className="hidden xl:flex items-center max-w-xs w-full ml-4">
            <div className="relative w-full">
              <input 
                type="text" 
                placeholder="Check company name..." 
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-3 pr-10 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-slate-800 placeholder-slate-400"
              />
              <button className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-blue-500 text-white p-1 rounded hover:bg-blue-600 transition-colors">
                <Search size={12} />
              </button>
            </div>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex items-center lg:hidden">
            <button 
              onClick={() => setIsOpen(!isOpen)} 
              className="text-slate-700 p-2 rounded-md hover:bg-slate-100 focus:outline-none z-50 relative"
              aria-label="Toggle Menu"
            >
              {isOpen ? <X size={26} className="text-slate-900" /> : <Menu size={26} />}
            </button>
          </div>
        </div>
      </div>

      {/* 3. FIXED SCREEN-BOUNDED MOBILE SLIDEOUT DRAWER */}
      <div className={`fixed inset-0 h-screen w-screen z-50 bg-white transform ${isOpen ? 'translate-x-0' : 'translate-x-full'} transition-transform duration-300 ease-in-out lg:hidden overflow-hidden`}>
        <div className="flex flex-col h-full w-full safe-top safe-bottom">
          
          {/* Header Bar */}
          <div className="w-full border-b border-slate-100 bg-white flex-shrink-0">
            <div className="max-w-md mx-auto w-full px-6 h-20 flex items-center justify-between">
              <span className="text-lg font-black text-slate-900 tracking-tight">FORMATION</span>
              <button onClick={() => setIsOpen(false)} className="text-slate-500 p-2 rounded-md hover:bg-slate-50">
                <X size={22} />
              </button>
            </div>
          </div>

          {/* Safe Scrolling Column */}
          <div className="flex-1 overflow-y-auto w-full bg-white">
            <div className="max-w-md mx-auto w-full px-6 py-8 flex flex-col space-y-8 min-h-max justify-between">
              
              {/* Search Module */}
              <div className="w-full text-center">
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">
                  Is your company name available?
                </label>
                <div className="relative max-w-sm mx-auto">
                  <input 
                    type="text" 
                    placeholder="Enter desired business name" 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-4 pr-12 py-3 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  />
                  <button className="absolute right-2 top-1/2 -translate-y-1/2 bg-blue-500 text-white p-2 rounded-lg hover:bg-blue-600 transition-colors">
                    <Search size={16} />
                  </button>
                </div>
              </div>

              {/* Navigation Links Stack */}
              <div className="space-y-1 text-center">
                
                {/* Dropdown 1: Packages */}
                <div className="border-b border-slate-100 pb-1">
                  <button 
                    onClick={() => toggleMobileSubmenu('packages')}
                    className="w-full flex justify-center items-center space-x-2 py-3 text-lg font-bold text-slate-800 hover:text-blue-600 transition-colors"
                  >
                    <span>Formation Packages</span>
                    <ChevronDown size={18} className={`transform transition-transform duration-200 ${activeMobileSubmenu === 'packages' ? 'rotate-180 text-blue-500' : 'text-slate-400'}`} />
                  </button>
                  
                  {activeMobileSubmenu === 'packages' && (
                    <div className="bg-slate-50 rounded-xl p-3 my-2 space-y-1 max-w-xs mx-auto">
                      {formationPackages.map((pkg, idx) => (
                        <a key={idx} href={`#${pkg.name.toLowerCase().replace(/\s+/g, '-')}`} className="block px-3 py-2 text-sm font-semibold text-slate-700 hover:text-blue-600 rounded-md transition-colors">
                          <div className="flex justify-between items-center">
                            <span>{pkg.name}</span>
                            <span className="text-xs font-bold bg-white px-2 py-0.5 rounded-full border border-slate-200 text-blue-600">{pkg.price}</span>
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {/* Dropdown 2: Business Services */}
                <div className="border-b border-slate-100 pb-1">
                  <button 
                    onClick={() => toggleMobileSubmenu('services')}
                    className="w-full flex justify-center items-center space-x-2 py-3 text-lg font-bold text-slate-800 hover:text-blue-600 transition-colors"
                  >
                    <span>Business Services</span>
                    <ChevronDown size={18} className={`transform transition-transform duration-200 ${activeMobileSubmenu === 'services' ? 'rotate-180 text-blue-500' : 'text-slate-400'}`} />
                  </button>
                  
                  {activeMobileSubmenu === 'services' && (
                    <div className="bg-slate-50 rounded-xl p-3 my-2 space-y-2 max-w-sm mx-auto text-left max-h-64 overflow-y-auto border border-slate-100">
                      {additionalServices.map((service, idx) => (
                        <a key={idx} href={`#${service.name.toLowerCase().replace(/\s+/g, '-')}`} className="block px-3 py-1.5 text-xs text-slate-700 font-semibold hover:text-blue-600 rounded-md transition-colors">
                          <span className="text-blue-500 mr-1.5">•</span> {service.name} 
                          <span className="text-[9px] text-slate-400 font-normal block ml-3 uppercase tracking-tight">{service.group}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <a href="#how-it-works" className="block py-3 text-lg font-bold text-slate-800 hover:text-blue-600 border-b border-slate-100 pb-1 transition-colors">How it Works</a>
                <a href="#pricing" className="block py-3 text-lg font-bold text-slate-800 hover:text-blue-600 border-b border-slate-100 pb-1 transition-colors">Pricing</a>
                <a href="#contact" className="block py-3 text-lg font-bold text-slate-800 hover:text-blue-600 transition-colors">Contact Us</a>
              </div>

              {/* Bottom Actions Area */}
              <div className="w-full text-center space-y-4 pt-4 border-t border-slate-100">
                <div className="flex justify-center space-x-6 text-sm font-medium">
                  <a href="#login" className="text-slate-600 hover:text-blue-600 transition-colors">Account Login</a>
                  <span className="text-slate-300">|</span>
                  <a href="#register" className="text-slate-600 hover:text-blue-600 transition-colors">Register</a>
                </div>
                
                <div className="bg-slate-950 text-slate-400 rounded-xl p-4 space-y-3 shadow-xl max-w-sm mx-auto">
                  <p className="font-semibold text-white text-xs">Need corporate setup assistance?</p>
                  <a href="tel:02071128684" className="inline-flex items-center justify-center space-x-2 bg-blue-500 hover:bg-blue-600 text-slate-950 font-black w-full py-3 rounded-lg transition-colors text-sm shadow-md">
                    <Phone size={16} />
                    <span>Call 0207 112 8684</span>
                  </a>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </header>
  );
}