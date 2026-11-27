export type Status = "libre" | "reserve" | "achete" | "offert";

export type PersonDTO = { id: string; name: string; birthday: string; sizes: string; hasPin: boolean };

/** Une idée telle que le serveur l'envoie au visiteur.
 *  `blind` : idée de sa propre liste — la réservation est retirée par le serveur. */
export type IdeaDTO = {
  id: string;
  title: string;
  link: string;
  note: string;
  price: number | null;
  forId: string;
  byId: string;
  eventKey: string;
  createdAt: string;
  blind: boolean;
  status: Status | null;
  resById: string | null;
  parts: string[];
  offeredAt: string | null;
};

export type EventDTO = {
  id: string;
  name: string;
  date: string;
  forIds: string[];
  kind: "noel" | "anniv" | "autre";
  age?: number | null;
};

export type State = { me: string | null; people: PersonDTO[]; ideas: IdeaDTO[]; events: EventDTO[] };
