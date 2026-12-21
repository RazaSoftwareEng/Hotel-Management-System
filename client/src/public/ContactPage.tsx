import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { contactInput, contactTopics, type ContactInput } from '@hotel/shared';
import { Alert, Field } from '../components/ui';
import { errorInfo, validate, type FieldErrors } from '../lib/forms';
import { publicService } from '../lib/services';
import { PageHero } from './PageHero';

const EMPTY: ContactInput = { name: '', email: '', hotel: '', phone: '', topic: 'Demo request', message: '' };

export function ContactPage() {
  const [form, setForm] = useState<ContactInput>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const send = useMutation({ mutationFn: publicService.sendContactMessage });
  const set = (k: keyof ContactInput) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const result = validate(contactInput, form);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    send.mutate(result.data);
  }

  return (
    <>
      <PageHero title="Let's talk about your hotel" crumb="Contact">
        Book a demo, ask about pricing or get help. We usually reply within one business day.
      </PageHero>

      <section className="section">
        <div className="container contact-grid">
          <div className="contact-info">
            <ContactItem icon={<Mail size={22} />} title="Email">
              <a href="mailto:hello@hms.com">hello@hms.com</a>
            </ContactItem>
            <ContactItem icon={<Phone size={22} />} title="Phone">
              <a href="tel:+923001234567">+92 300 1234567</a>
            </ContactItem>
            <ContactItem icon={<MapPin size={22} />} title="Office">
              <span>Blue Area, Islamabad, Pakistan</span>
            </ContactItem>
            <ContactItem icon={<Clock size={22} />} title="Support hours">
              <span>24/7 for customers · Sales: Mon–Sat, 9am–6pm</span>
            </ContactItem>
          </div>

          <div className="contact-form">
            {send.isSuccess ? (
              <div className="success-box" role="status">
                <span className="icon-circle">
                  <CheckCircle2 size={32} />
                </span>
                <h2>Thank you, {form.name.split(' ')[0]}!</h2>
                <p className="muted">
                  Your message has been received. Reference <strong className="mono">{send.data.ticket}</strong>. Our
                  team will contact you at {form.email.trim().toLowerCase()} soon.
                </p>
                <button
                  className="btn"
                  onClick={() => {
                    setForm(EMPTY);
                    send.reset();
                  }}
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form className="form" onSubmit={submit} noValidate>
                <div>
                  <h2 style={{ marginBottom: '0.25rem' }}>Send us a message</h2>
                  <p className="muted small" style={{ margin: 0 }}>
                    Fields marked * are required.
                  </p>
                </div>
                {send.error && <Alert>{errorInfo(send.error).message}</Alert>}
                <div className="grid-2">
                  <Field label="Full name *" error={errors.name}>
                    <input value={form.name} onChange={set('name')} autoComplete="name" placeholder="Your name" />
                  </Field>
                  <Field label="Work email *" error={errors.email}>
                    <input type="email" value={form.email} onChange={set('email')} autoComplete="email" placeholder="you@hotel.com" />
                  </Field>
                  <Field label="Hotel / property" error={errors.hotel}>
                    <input value={form.hotel} onChange={set('hotel')} autoComplete="organization" placeholder="Property name" />
                  </Field>
                  <Field label="Phone" error={errors.phone}>
                    <input type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" placeholder="+92 ..." />
                  </Field>
                </div>
                <Field label="How can we help? *" error={errors.topic}>
                  <select value={form.topic} onChange={set('topic')}>
                    {contactTopics.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Message *" error={errors.message}>
                  <textarea rows={5} value={form.message} onChange={set('message')} placeholder="Tell us about your property and what you need" />
                </Field>
                <button className="btn btn--primary btn--lg" type="submit" disabled={send.isPending}>
                  {send.isPending ? 'Sending…' : (
                    <>
                      Send message <Send size={16} />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function ContactItem({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="contact-item">
      <span className="icon-box">{icon}</span>
      <div>
        <b>{title}</b>
        {children}
      </div>
    </div>
  );
}
