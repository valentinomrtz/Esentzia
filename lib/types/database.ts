export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      collection_items: {
        Row: {
          activo: boolean;
          actualizado_en: string;
          creado_en: string;
          etiquetas_estacion: Database["public"]["Enums"]["estacion"][];
          etiquetas_momento: Database["public"]["Enums"]["momento"][];
          etiquetas_ocasion: string[];
          fecha_compra: string | null;
          fragrance_id: string;
          id: string;
          longevidad_percibida: number | null;
          nivel_restante: number;
          nota_personal: string | null;
          proyeccion_percibida: number | null;
          tamano_ml: number | null;
          user_id: string;
          valoracion_personal: number | null;
        };
        ComputedFields: never;
        Insert: {
          activo?: boolean;
          actualizado_en?: string;
          creado_en?: string;
          etiquetas_estacion?: Database["public"]["Enums"]["estacion"][];
          etiquetas_momento?: Database["public"]["Enums"]["momento"][];
          etiquetas_ocasion?: string[];
          fecha_compra?: string | null;
          fragrance_id: string;
          id?: string;
          longevidad_percibida?: number | null;
          nivel_restante?: number;
          nota_personal?: string | null;
          proyeccion_percibida?: number | null;
          tamano_ml?: number | null;
          user_id?: string;
          valoracion_personal?: number | null;
        };
        Update: {
          activo?: boolean;
          actualizado_en?: string;
          creado_en?: string;
          etiquetas_estacion?: Database["public"]["Enums"]["estacion"][];
          etiquetas_momento?: Database["public"]["Enums"]["momento"][];
          etiquetas_ocasion?: string[];
          fecha_compra?: string | null;
          fragrance_id?: string;
          id?: string;
          longevidad_percibida?: number | null;
          nivel_restante?: number;
          nota_personal?: string | null;
          proyeccion_percibida?: number | null;
          tamano_ml?: number | null;
          user_id?: string;
          valoracion_personal?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "collection_items_fragrance_fk";
            columns: ["fragrance_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "fragrances";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      fragrances: {
        Row: {
          acordes: string[];
          actualizado_en: string;
          anio: number | null;
          concentracion: Database["public"]["Enums"]["concentracion"] | null;
          creado_en: string;
          familia_olfativa: string | null;
          fuente: Database["public"]["Enums"]["fuente"];
          genero_percibido: Database["public"]["Enums"]["genero_percibido"] | null;
          id: string;
          id_externo: string | null;
          imagen_atribucion: string | null;
          imagen_blur: string | null;
          imagen_fuente_url: string | null;
          imagen_licencia_url: string | null;
          imagen_origen: Database["public"]["Enums"]["imagen_origen"] | null;
          imagen_path: string | null;
          imagen_thumb_path: string | null;
          marca: string;
          nombre: string;
          notas_corazon: string[];
          notas_fondo: string[];
          notas_salida: string[];
          perfumista: string | null;
          url_fuente: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          acordes?: string[];
          actualizado_en?: string;
          anio?: number | null;
          concentracion?: Database["public"]["Enums"]["concentracion"] | null;
          creado_en?: string;
          familia_olfativa?: string | null;
          fuente?: Database["public"]["Enums"]["fuente"];
          genero_percibido?: Database["public"]["Enums"]["genero_percibido"] | null;
          id?: string;
          id_externo?: string | null;
          imagen_atribucion?: string | null;
          imagen_blur?: string | null;
          imagen_fuente_url?: string | null;
          imagen_licencia_url?: string | null;
          imagen_origen?: Database["public"]["Enums"]["imagen_origen"] | null;
          imagen_path?: string | null;
          imagen_thumb_path?: string | null;
          marca: string;
          nombre: string;
          notas_corazon?: string[];
          notas_fondo?: string[];
          notas_salida?: string[];
          perfumista?: string | null;
          url_fuente?: string | null;
          user_id?: string;
        };
        Update: {
          acordes?: string[];
          actualizado_en?: string;
          anio?: number | null;
          concentracion?: Database["public"]["Enums"]["concentracion"] | null;
          creado_en?: string;
          familia_olfativa?: string | null;
          fuente?: Database["public"]["Enums"]["fuente"];
          genero_percibido?: Database["public"]["Enums"]["genero_percibido"] | null;
          id?: string;
          id_externo?: string | null;
          imagen_atribucion?: string | null;
          imagen_blur?: string | null;
          imagen_fuente_url?: string | null;
          imagen_licencia_url?: string | null;
          imagen_origen?: Database["public"]["Enums"]["imagen_origen"] | null;
          imagen_path?: string | null;
          imagen_thumb_path?: string | null;
          marca?: string;
          nombre?: string;
          notas_corazon?: string[];
          notas_fondo?: string[];
          notas_salida?: string[];
          perfumista?: string | null;
          url_fuente?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      push_subscription: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          failed_count: number;
          id: string;
          last_sent_at: string | null;
          p256dh: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          failed_count?: number;
          id?: string;
          last_sent_at?: string | null;
          p256dh: string;
          user_id?: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          failed_count?: number;
          id?: string;
          last_sent_at?: string | null;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      recommendation_history: {
        Row: {
          creado_en: string;
          id: string;
          modelo: string | null;
          prompt: string;
          respuesta_json: NonNullable<Json>;
          user_id: string;
          version_prompt: string | null;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          id?: string;
          modelo?: string | null;
          prompt: string;
          respuesta_json: NonNullable<Json>;
          user_id?: string;
          version_prompt?: string | null;
        };
        Update: {
          creado_en?: string;
          id?: string;
          modelo?: string | null;
          prompt?: string;
          respuesta_json?: NonNullable<Json>;
          user_id?: string;
          version_prompt?: string | null;
        };
        Relationships: [];
      };
      usage_log: {
        Row: {
          clima: string | null;
          collection_item_id: string;
          creado_en: string;
          fecha: string;
          id: string;
          nota: string | null;
          ocasion_texto: string | null;
          user_id: string;
          valoracion_del_dia: number | null;
        };
        ComputedFields: never;
        Insert: {
          clima?: string | null;
          collection_item_id: string;
          creado_en?: string;
          fecha?: string;
          id?: string;
          nota?: string | null;
          ocasion_texto?: string | null;
          user_id?: string;
          valoracion_del_dia?: number | null;
        };
        Update: {
          clima?: string | null;
          collection_item_id?: string;
          creado_en?: string;
          fecha?: string;
          id?: string;
          nota?: string | null;
          ocasion_texto?: string | null;
          user_id?: string;
          valoracion_del_dia?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "usage_log_collection_item_fk";
            columns: ["collection_item_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "collection_items";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      wishlist: {
        Row: {
          acordes: string[];
          actualizado_en: string;
          collection_item_id: string | null;
          concentracion: Database["public"]["Enums"]["concentracion"] | null;
          creado_en: string;
          estado: Database["public"]["Enums"]["estado_deseo"];
          familia_olfativa: string | null;
          fuente: Database["public"]["Enums"]["fuente"];
          id: string;
          id_externo: string | null;
          imagen_atribucion: string | null;
          imagen_blur: string | null;
          imagen_fuente_url: string | null;
          imagen_licencia_url: string | null;
          imagen_origen: Database["public"]["Enums"]["imagen_origen"] | null;
          imagen_path: string | null;
          imagen_thumb_path: string | null;
          marca: string;
          motivo: string | null;
          nombre: string;
          notas_corazon: string[];
          notas_fondo: string[];
          notas_salida: string[];
          precio_objetivo: number | null;
          url_fuente: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          acordes?: string[];
          actualizado_en?: string;
          collection_item_id?: string | null;
          concentracion?: Database["public"]["Enums"]["concentracion"] | null;
          creado_en?: string;
          estado?: Database["public"]["Enums"]["estado_deseo"];
          familia_olfativa?: string | null;
          fuente?: Database["public"]["Enums"]["fuente"];
          id?: string;
          id_externo?: string | null;
          imagen_atribucion?: string | null;
          imagen_blur?: string | null;
          imagen_fuente_url?: string | null;
          imagen_licencia_url?: string | null;
          imagen_origen?: Database["public"]["Enums"]["imagen_origen"] | null;
          imagen_path?: string | null;
          imagen_thumb_path?: string | null;
          marca: string;
          motivo?: string | null;
          nombre: string;
          notas_corazon?: string[];
          notas_fondo?: string[];
          notas_salida?: string[];
          precio_objetivo?: number | null;
          url_fuente?: string | null;
          user_id?: string;
        };
        Update: {
          acordes?: string[];
          actualizado_en?: string;
          collection_item_id?: string | null;
          concentracion?: Database["public"]["Enums"]["concentracion"] | null;
          creado_en?: string;
          estado?: Database["public"]["Enums"]["estado_deseo"];
          familia_olfativa?: string | null;
          fuente?: Database["public"]["Enums"]["fuente"];
          id?: string;
          id_externo?: string | null;
          imagen_atribucion?: string | null;
          imagen_blur?: string | null;
          imagen_fuente_url?: string | null;
          imagen_licencia_url?: string | null;
          imagen_origen?: Database["public"]["Enums"]["imagen_origen"] | null;
          imagen_path?: string | null;
          imagen_thumb_path?: string | null;
          marca?: string;
          motivo?: string | null;
          nombre?: string;
          notas_corazon?: string[];
          notas_fondo?: string[];
          notas_salida?: string[];
          precio_objetivo?: number | null;
          url_fuente?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wishlist_collection_item_fk";
            columns: ["collection_item_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "collection_items";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      wishlist_share: {
        Row: {
          created_at: string;
          id: string;
          revoked_at: string | null;
          token: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          revoked_at?: string | null;
          token: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          revoked_at?: string | null;
          token?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      revoke_wishlist_share: { Args: Record<PropertyKey, never>; Returns: undefined };
      rotate_wishlist_share: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          revoked_at: string;
          token: string;
        }[];
      };
      text_array_valid: {
        Args: { arr: string[]; max_items: number; max_len: number };
        Returns: boolean;
      };
    };
    Enums: {
      concentracion: "edc" | "edt" | "edp" | "parfum" | "extrait" | "otro";
      estacion: "primavera" | "verano" | "otono" | "invierno";
      estado_deseo: "deseado" | "comprado" | "descartado";
      fuente: "scento" | "fragella" | "perfume_picks" | "manual";
      genero_percibido: "masculino" | "femenino" | "unisex";
      imagen_origen: "proveedor" | "subida" | "url";
      momento: "dia" | "noche";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      concentracion: ["edc", "edt", "edp", "parfum", "extrait", "otro"],
      estacion: ["primavera", "verano", "otono", "invierno"],
      estado_deseo: ["deseado", "comprado", "descartado"],
      fuente: ["scento", "fragella", "perfume_picks", "manual"],
      genero_percibido: ["masculino", "femenino", "unisex"],
      imagen_origen: ["proveedor", "subida", "url"],
      momento: ["dia", "noche"],
    },
  },
} as const;
