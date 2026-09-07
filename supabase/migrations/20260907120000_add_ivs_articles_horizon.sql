-- Pass 4: Now vs On deck horizon on ivs_articles.
-- Default now. Future silicon (Orin Nano 2) is backfilled to on_deck.

alter table public.ivs_articles
  add column if not exists horizon text not null default 'now';

alter table public.ivs_articles
  drop constraint if exists ivs_articles_horizon_check;

alter table public.ivs_articles
  add constraint ivs_articles_horizon_check
  check (horizon in ('now', 'on_deck'));

create index if not exists ivs_articles_horizon_idx
  on public.ivs_articles (horizon);

update public.ivs_articles
  set horizon = 'now'
  where horizon is null;

update public.ivs_articles
  set horizon = 'on_deck'
  where title ilike '%orin nano 2%';
