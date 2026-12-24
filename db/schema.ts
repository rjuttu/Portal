import {sqliteTable,text,integer} from "drizzle-orm/sqlite-core";
export const spaces=sqliteTable("spaces",{id:text("id").primaryKey(),pin:text("pin").unique(),value:text("value").notNull(),expires:integer("expires").notNull(),rev:integer("rev").notNull()});
export const attempts=sqliteTable("attempts",{id:text("id").primaryKey(),hits:integer("hits").notNull(),expires:integer("expires").notNull()});

export const profiles=sqliteTable("profiles",{
  owner:text("owner").primaryKey(), handle:text("handle").notNull().unique(),
  name:text("name").notNull(), color:text("color").notNull()
});
export const connections=sqliteTable("connections",{
  pair:text("pair").primaryKey(), sender:text("sender").notNull(), recipient:text("recipient").notNull(),
  accepted:integer("accepted").notNull()
});
export const vault=sqliteTable("vault",{
  id:text("id").primaryKey(), owner:text("owner").notNull(), title:text("title").notNull(),
  created:integer("created").notNull(), body:text("body").notNull()
});
export const devices=sqliteTable("devices",{
  id:text("id").primaryKey(), owner:text("owner").notNull(), name:text("name").notNull(), created:integer("created").notNull()
});

export const feedback=sqliteTable("feedback",{
  id:text("id").primaryKey(), created:integer("created").notNull(),
  kind:text("kind").notNull(), answers:text("answers").notNull()
});
