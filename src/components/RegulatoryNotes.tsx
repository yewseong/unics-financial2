import React from 'react';
import { Scale, Building2, Stethoscope, Package, Clock, UserCheck, ShieldAlert, Globe } from 'lucide-react';

export const RegulatoryNotes: React.FC = () => {
  const issues = [
    {
      title: 'Act 586 Platform Licensing',
      icon: <Building2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      tag: 'Ministry of Health Malaysia',
      content:
        'Whether UNICSMED requires a Private Healthcare Facilities and Services Act 1998 (Act 586) operating licence. If the Ministry of Health views an on-demand clinical dispatch platform as providing home nursing healthcare services directly rather than acting as a technology aggregator, formal licensing, medical directorship, and facility audits will apply.',
    },
    {
      title: 'Freelance Nurse Annual Practising Certificates (APC)',
      icon: <Stethoscope className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      tag: 'Malaysian Nursing Board',
      content:
        'Whether freelance nurses can hold an active Annual Practising Certificate (APC) as independent gig contractors, or whether UNICSMED must employ them on formal payroll. The Malaysian Nursing Board may require nurses to be under direct institutional clinical supervision or covered by employer vicarious liability.',
    },
    {
      title: 'Founder Operational Burden (Years 1 & 2)',
      icon: <UserCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      tag: 'Operational Governance',
      content:
        'Founders handle bookings, customer care, nurse dispatch, and clinical escalation emergencies in years 1 and 2 until the first operational hire joins (modelled at month 25). Founder burnout and rota availability must be planned and monitored.',
    },
    {
      title: 'Dual Practice & Employer Permission',
      icon: <ShieldAlert className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      tag: 'Employment & Medical Council',
      content:
        'Providers who also work in government hospitals, university medical centres, or private clinics need written permission from their primary employer where required by employment contracts, statutory civil service circulars, or Malaysian Medical Council (MMC) regulations.',
    },
    {
      title: 'Cross-Border Cloud Health Records Data Protection',
      icon: <Globe className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      tag: 'Personal Data Protection Act (PDPA)',
      content:
        'Patient health records and wound photos stored in international cloud services (such as Render or Cloudflare) must comply with Malaysian health data protection rules, including mandatory explicit patient consent for overseas data transmission and processing if cloud server regions reside outside Malaysia.',
    },
    {
      title: 'Medical Device Authority (MDA) Distribution Licence',
      icon: <Package className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      tag: 'Act 737 Compliance',
      content:
        'Which licence UNICSMED requires under the Medical Device Act 2012 (Act 737) as an establishment distributing, storing, and retailing sterile wound dressings and negative pressure wound therapy (NPWT) consumables to healthcare practitioners and patients.',
    },
    {
      title: 'Working Capital, Tax & Float Exclusions',
      icon: <Clock className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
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
            <Scale className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              What the Numbers Cannot Settle
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
            Critical statutory, regulatory, and legal hurdles in Malaysia that sit outside this financial simulation model and require senior legal counsel before commercial launch.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {issues.map((item) => (
            <div
              key={item.title}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-3 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-950/60 rounded-lg shrink-0">
                    {item.icon}
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {item.tag}
                  </span>
                </div>

                <h3 className="font-heading font-bold text-slate-900 dark:text-slate-100 text-base">
                  {item.title}
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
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
