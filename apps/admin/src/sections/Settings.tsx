'use client';

import { useCallback, useEffect, useState } from 'react';
import { RowsSkeleton } from '@/components/ListParts';
import { Button, Field, PageHead, Panel, Switch, Tabs } from '@/components/ui';
import { useAdmin } from '@/lib/admin';
import type { AdConfig, PolicyRow, SiteSettings } from '@/lib/types';

const SITE = '/api/admin/site-settings';

export function SettingsSection({ tab }: { tab: string }) {
  const active = ['ads', 'legal'].includes(tab) ? tab : 'website';
  return (
    <>
      <PageHead title="Settings" />
      <Tabs
        page="settings"
        active={active}
        tabs={[
          { id: 'website', label: 'Website' },
          { id: 'ads', label: 'Google ads' },
          { id: 'legal', label: 'Legal pages' },
        ]}
      />
      {active === 'website' && <Website />}
      {active === 'ads' && <GoogleAds />}
      {active === 'legal' && <LegalPages />}
    </>
  );
}

function Website() {
  const { load, change } = useAdmin();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  useEffect(() => {
    load<{ settings: SiteSettings }>(SITE).then((res) => res && setSettings(res.settings));
  }, [load]);
  if (!settings) return <RowsSkeleton label="Loading settings" />;

  // A switch saves at once, and goes back if the server refuses.
  const flip = async (key: 'autoApproveCreators' | 'autoApproveSeries', next: boolean) => {
    setSettings((s) => s && { ...s, [key]: next });
    const ok = await change(SITE, 'PUT', { [key]: next }, 'Saved.');
    if (!ok) setSettings((s) => s && { ...s, [key]: !next });
  };
  const { announcementEnabled, announcementText, announcementLink } = settings;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Panel title="Approval">
        <div className="mt-1 divide-y divide-stoneBorder">
          <Switch
            label="Approve creators automatically"
            hint="Off: new creators wait under People."
            checked={settings.autoApproveCreators}
            onChange={(next) => flip('autoApproveCreators', next)}
          />
          {settings.autoApproveSeries !== undefined && (
            <Switch
              label="Approve videos automatically"
              hint="Off: new videos wait under Videos."
              checked={settings.autoApproveSeries}
              onChange={(next) => flip('autoApproveSeries', next)}
            />
          )}
        </div>
      </Panel>

      <Panel title="Announcement bar" note="The line at the very top of the website.">
        <form
          className="mt-3 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            change(
              SITE,
              'PUT',
              { announcementEnabled, announcementText, announcementLink },
              'Announcement saved.',
            );
          }}
        >
          <p
            className={`rounded-lg px-4 py-2 text-center text-xs font-medium ${
              announcementEnabled && announcementText
                ? 'bg-petrol text-white'
                : 'border border-dashed border-borderStrong text-inkMuted'
            }`}
          >
            {announcementEnabled && announcementText ? announcementText : 'The bar is hidden.'}
          </p>
          <Switch
            label="Show the bar"
            hint="Takes effect when you save."
            checked={announcementEnabled}
            onChange={(next) => setSettings({ ...settings, announcementEnabled: next })}
          />
          <Field label="Text">
            {(field) => (
              <input
                {...field}
                maxLength={240}
                value={announcementText}
                onChange={(e) => setSettings({ ...settings, announcementText: e.target.value })}
              />
            )}
          </Field>
          <Field label="Page it opens" hint="For example /prompts">
            {(field) => (
              <input
                {...field}
                maxLength={120}
                value={announcementLink}
                onChange={(e) => setSettings({ ...settings, announcementLink: e.target.value })}
              />
            )}
          </Field>
          <Button type="submit" kind="primary">
            Save announcement
          </Button>
        </form>
      </Panel>
    </div>
  );
}

const AD_FIELDS: Array<{ key: keyof AdConfig; label: string; hint: string }> = [
  {
    key: 'adsensePublisherId',
    label: 'AdSense publisher ID',
    hint: 'Starts with ca-pub-. Ads stay off while this is empty.',
  },
  { key: 'adsenseBannerSlotId', label: 'AdSense banner slot', hint: 'The number of the ad unit.' },
  { key: 'admobRewardedUnitId', label: 'AdMob rewarded unit', hint: 'For the mobile app.' },
];

function GoogleAds() {
  const { load, change } = useAdmin();
  const [config, setConfig] = useState<AdConfig | null>(null);
  useEffect(() => {
    load<{ config: AdConfig }>('/api/admin/ad-config').then((res) => res && setConfig(res.config));
  }, [load]);
  if (!config) return <RowsSkeleton label="Loading settings" />;

  return (
    <Panel className="max-w-xl">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          change(
            '/api/admin/ad-config',
            'PUT',
            Object.fromEntries(AD_FIELDS.map(({ key }) => [key, (config[key] || '').trim()])),
            'Google ads settings saved.',
          );
        }}
      >
        {AD_FIELDS.map(({ key, label, hint }) => (
          <Field key={key} label={label} hint={hint}>
            {(field) => (
              <input
                {...field}
                value={config[key] || ''}
                onChange={(e) => setConfig({ ...config, [key]: e.target.value })}
              />
            )}
          </Field>
        ))}
        <Button type="submit" kind="primary">
          Save
        </Button>
      </form>
    </Panel>
  );
}

function LegalPages() {
  const { load, change } = useAdmin();
  const [policies, setPolicies] = useState<PolicyRow[] | null>(null);
  const [slug, setSlug] = useState('');

  const reload = useCallback(
    () =>
      load<{ policies: PolicyRow[] }>('/api/admin/policies').then(
        (res) => res && setPolicies(res.policies),
      ),
    [load],
  );
  useEffect(() => {
    reload();
  }, [reload]);

  if (!policies) return <RowsSkeleton label="Loading legal pages" />;
  const current = policies.find((p) => p.slug === slug) || policies[0];
  if (!current) return <p className="text-sm text-inkMuted">There are no legal pages yet.</p>;
  const edit = (patch: Partial<PolicyRow>) =>
    setPolicies(policies.map((p) => (p.slug === current.slug ? { ...p, ...patch } : p)));

  return (
    <Panel>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const { title, contentMarkdown } = current;
          const ok = await change(
            `/api/admin/policies/${current.slug}`,
            'PUT',
            { title, contentMarkdown },
            `${title} is published.`,
          );
          // Only the version changes; unsaved text on the other pages stays.
          if (ok) edit({ version: current.version + 1 });
        }}
      >
        <Field label="Page">
          {(field) => (
            <select
              {...field}
              value={current.slug}
              onChange={(e) => setSlug(e.target.value)}
              className={`${field.className} max-w-sm`}
            >
              {policies.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Title">
          {(field) => (
            <input
              {...field}
              required
              value={current.title}
              onChange={(e) => edit({ title: e.target.value })}
            />
          )}
        </Field>
        <Field label="Text" hint="Start a line with ## to make it a heading.">
          {(field) => (
            <textarea
              {...field}
              rows={16}
              value={current.contentMarkdown}
              onChange={(e) => edit({ contentMarkdown: e.target.value })}
              className={`${field.className} leading-relaxed`}
            />
          )}
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" kind="primary">
            Publish
          </Button>
          <p className="text-sm text-inkMuted">
            Version {current.version} is on the website. The last 10 versions are kept.
          </p>
        </div>
      </form>
    </Panel>
  );
}
