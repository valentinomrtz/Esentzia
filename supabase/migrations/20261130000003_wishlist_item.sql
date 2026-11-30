-- wishlist.collection_item_id: ítem de la colección al que se pasó el deseo (evita duplicados).
-- FK compuesta por usuario; al borrar el ítem solo se anula collection_item_id (no user_id).
alter table public.wishlist add column collection_item_id uuid;

alter table public.wishlist
  add constraint wishlist_collection_item_fk
  foreign key (collection_item_id, user_id) references public.collection_items (id, user_id)
  on delete set null (collection_item_id);

create index wishlist_collection_item_idx on public.wishlist (collection_item_id)
  where collection_item_id is not null;
