import {sqliteTable,text,integer} from "drizzle-orm/sqlite-core";
export const spaces=sqliteTable("spaces",{id:text("id").primaryKey(),pin:text("pin").unique(),value:text("value").notNull(),expires:integer("expires").notNull(),rev:integer("rev").notNull()});
export const attempts=sqliteTable("attempts",{id:text("id").primaryKey(),hits:integer("hits").notNull(),expires:integer("expires").notNull()});
