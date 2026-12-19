import { BookOpen, CalendarDays, ArrowUpRight } from "lucide-react";
import { type Committee, type Slot, timeInDelhi } from "@/lib/model";
import { Form } from "./form";
export function RefId({ id }: { id: string }) {
  return <input type="hidden" name="id" value={id} />;
}
export function Options({ list }: { list: Committee[] }) {
  return list.map((c) => (
    <option key={c.id} value={c.id}>
      {c.name}
    </option>
  ));
}
export function Guides({ list }: { list: Committee[] }) {
  return (
    <section className="panel">
      <h3>
        <BookOpen />
        Background guides
      </h3>
      {!list.length && (
        <p>Guides will appear here when the committees are announced.</p>
      )}
      {list.map((c) => (
        <div className="item" key={c.id}>
          <h4>{c.name}</h4>
          <p>{c.agenda}</p>
          {c.guide_url ? (
            <a
              href={c.guide_url}
              className="textLink"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open guide <ArrowUpRight />
            </a>
          ) : (
            <small>Guide pending</small>
          )}
        </div>
      ))}
    </section>
  );
}
export function Schedule({
  slots,
  admin = false,
}: {
  slots: Slot[];
  admin?: boolean;
}) {
  return (
    <section className="panel">
      <h3>
        <CalendarDays />
        Itinerary
      </h3>
      {!slots.length && <p>The schedule has yet to be published.</p>}
      {slots.map((s) => (
        <div className="item split" data-reveal="" key={s.id}>
          <div>
            <small>{timeInDelhi(s.starts_at)} IST</small>
            <h4>{s.title}</h4>
            <p>{s.venue}</p>
          </div>
          {admin && (
            <Form
              command="removeSlot"
              label="Remove"
              secondary
              confirm="Remove this session from the itinerary?"
            >
              <RefId id={s.id} />
            </Form>
          )}
        </div>
      ))}
    </section>
  );
}
