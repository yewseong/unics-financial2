import React from 'react';
import { Scale, Building2, Stethoscope, Package, Clock, UserCheck, ShieldAlert, Globe, Briefcase } from 'lucide-react';

export const RegulatoryNotes: React.FC = () => {
  const issues = [
    {
      title: 'Private Employment Agency Licence for Nurse Commission',
      icon: <Briefcase className="w-5 h-5 text-[#112D4E] dark:text-[#DBE2EF]" />,
      tag: 'Act 246 Compliance',
      content:
        'A lawyer must confirm whether paying commissions to affiliate partners for recruiting nurses requires a Private Employment Agency Licence under the Private Employment Agencies Act 1981 (Act 246) or Ministry of Human Resources regulations.',
    },
    {
      title: 'Founder Operational Coverage Until First Hire',
      icon: <UserCheck className="w-5 h-5 text-[#112D4E] dark:text-[#DBE2EF]" />,
      tag: 'Operational Governance',
      content:
        'Founders handle all bookings, customer inquiries, emergency triage, and clinical escalations personally until the first operational hire joins (modelled from Month 25 / Year 3). Founder 24/7 rota availability must be planned.',
    },
    {
      title: 'Day Job Employer Permission for Doctors & Nurses',
      icon: <ShieldAlert className="w-5 h-5 text-[#112D4E] dark:text-[#DBE2EF]" />,
      tag: 'Employment & Medical Council',
      content:
        'Doctors and nurses with a primary day job (government hospital, university medical centre, or private healthcare facility) may require written permission from their employer before providing home wound care visits after work hours.',
    },
    {
      title: 'Data Protection Law for Health Records & Photos Abroad',
      icon: <Globe className="w-5 h-5 text-[#112D4E] dark:text-[#DBE2EF]" />,
      tag: 'PDPA & Health Data Privacy',
      content:
        'A lawyer must confirm what Malaysian data protection law (Personal Data Protection Act 2010) and medical confidentiality regulations require when patient health records, wound assessment notes, and photos are stored abroad in overseas cloud services (such as Render or Cloudflare).',
    },
    {
      title: 'Act 586 Platform & Facility Licensing',
      icon: <Building2 className="w-5 h-5 text-[#112D4E] dark:text-[#DBE2EF]" />,
      tag: 'Ministry of Health Malaysia',
      content:
        'Whether UNICSMED requires a Private Healthcare Facilities and Services Act 1998 (Act 586) licence. If the MOH treats an on-demand clinical dispatch platform as providing home nursing healthcare services directly rather than as a technology intermediary, formal licensing, clinical governance, and facility audits will apply.',
    },
    {
      title: 'Freelance Nurse Annual Practising Certificates (APC)',
      icon: <Stethoscope className="w-5 h-5 text-[#112D4E] dark:text-[#DBE2EF]" />,
      tag: 'Malaysian Nursing Board',
      content:
        'Whether freelance nurses can hold an active Annual Practising Certificate (APC) as independent gig contractors, or whether UNICSMED must employ them on formal payroll. The Malaysian Nursing Board may require nurses to be under direct institutional clinical supervision.',
    },
    {
      title: 'Medical Device Authority (MDA) Distribution Licence',
      icon: <Package className="w-5 h-5 text-[#112D4E] dark:text-[#DBE2EF]" />,
      tag: 'Act 737 Compliance',
      content:
        'Which licence UNICSMED requires under the Medical Device Act 2012 (Act 737) as an establishment distributing, storing, and retailing sterile wound dressings and negative pressure wound therapy (NPWT) consumables to healthcare practitioners and patients.',
    },
    {
      title: 'Working Capital, Tax & Float Exclusions',
      icon: <Clock className="w-5 h-5 text-[#112D4E] dark:text-[#DBE2EF]" />,
      tag: 'Financial Model Scope',
      content:
        'This financial simulator evaluates operational cash flow at constant today’s prices before corporate taxation. It excludes upfront bulk dressing inventory purchases, sales & service tax (SST), corporate income tax liabilities, and payment gateway multi-day settlement float timing.',
    },
  ];

  return (
    <section id="regulatory" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
            <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              What the Numbers Cannot Settle
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
            Critical statutory, regulatory, and legal governance requirements in Malaysia that sit outside this financial simulation model and require senior legal counsel before commercial launch.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {issues.map((item) => (
            <div
              key={item.title}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-3 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="p-2 bg-[#DBE2EF] dark:bg-[#112D4E] rounded-lg shrink-0">
                    {item.icon}
                  </div>
                  <span className="text-[13px] font-semibold text-slate-500 dark:text-slate-400">
                    {item.tag}
                  </span>
                </div>

                <h3 className="font-heading font-bold text-slate-900 dark:text-slate-100 text-sm leading-snug">
                  {item.title}
                </h3>

                <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  {item.content}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
