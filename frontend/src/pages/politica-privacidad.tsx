import { useNavigate } from "react-router-dom";
import NavbarAuto from "../components/navbar-auto";
import Footer from "../components/footer";
import {
  ShieldCheckIcon,
  LockClosedIcon,
  UserIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  ArrowLeftIcon,
  CreditCardIcon,
} from "@heroicons/react/24/outline";

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  id?: string;
}

function Section({ icon, title, children, id }: SectionProps) {
  return (
    <section
      id={id}
      className="rounded-2xl border p-6 sm:p-8 scroll-mt-24"
      style={{
        backgroundColor: "var(--color-bg-card)",
        borderColor: "var(--color-border)",
      }}
    >
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{
            backgroundColor: "rgba(34, 197, 94, 0.12)",
            color: "var(--color-accent)",
          }}
        >
          {icon}
        </div>
        <h2
          className="text-lg sm:text-xl font-bold"
          style={{ color: "var(--color-text)" }}
        >
          {title}
        </h2>
      </div>
      <div
        className="text-sm sm:text-base leading-relaxed space-y-3"
        style={{ color: "var(--color-text-muted)" }}
      >
        {children}
      </div>
    </section>
  );
}

export default function PoliticaPrivacidadPage() {
  const navigate = useNavigate();

  return (
    <div className="page-container min-h-screen flex flex-col">
      <NavbarAuto />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1 w-full">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-sm font-medium mb-6 hover:opacity-70 transition-opacity"
          style={{ color: "var(--color-text-muted)" }}
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Volver
        </button>

        <div className="rounded-3xl p-8 sm:p-10 mb-8 border bg-gradient-to-br from-green-500/10 to-emerald-500/5" style={{ borderColor: "rgba(34, 197, 94, 0.3)" }}>
          <div className="flex items-center gap-3 mb-3">
            <ShieldCheckIcon className="w-9 h-9 text-green-500" />
            <h1 className="text-2xl sm:text-4xl font-black" style={{ color: "var(--color-text)" }}>
              Política de Privacidad y Tratamiento de Datos
            </h1>
          </div>
          <p className="text-sm sm:text-base" style={{ color: "var(--color-text-muted)" }}>
            En Lubix protegemos tu información personal y respetamos tu derecho
            fundamental al habeas data. Esta política explica qué datos
            recolectamos, cómo los usamos y cuáles son tus derechos.
          </p>
          <p className="text-xs mt-4" style={{ color: "var(--color-text-muted)" }}>
            Última actualización: 10 de diciembre de 2026
          </p>
        </div>

        <div className="space-y-6">
          <Section icon={<UserIcon className="w-6 h-6" />} title="1. Responsable del tratamiento">
            <p>
              El responsable del tratamiento de tus datos personales es
              <strong style={{ color: "var(--color-text)" }}> Lubix</strong>,
              marketplace de compras en línea con domicilio en Colombia. Para
              cualquier consulta relacionada con esta política puedes escribir a
              <strong style={{ color: "var(--color-text)" }}> privacidad@lubix.com</strong>.
            </p>
          </Section>

          <Section icon={<DocumentTextIcon className="w-6 h-6" />} title="2. Datos que recolectamos">
            <p>Podemos recolectar las siguientes categorías de datos personales:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Datos de identificación: nombre, apellido, número de documento y NIT (en el caso de empresas).</li>
              <li>Datos de contacto: correo electrónico, número de teléfono y dirección.</li>
              <li>Datos de acceso: correo electrónico, contraseña cifrada y estado de verificación de la cuenta.</li>
              <li>Datos de la empresa: nombre, NIT, dígito de verificación y dirección comercial.</li>
              <li>Datos de uso: historial de compras, productos consultados, solicitudes PQRS y preferencias dentro de la plataforma.</li>
              <li>Datos técnicos: dirección IP, tipo de dispositivo, navegador y datos de navegación.</li>
            </ul>
          </Section>

          <Section icon={<DocumentTextIcon className="w-6 h-6" />} title="3. Finalidades del tratamiento">
            <p>Tus datos serán utilizados para:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Crear, verificar y administrar tu cuenta de usuario o empresa.</li>
              <li>Prestar los servicios del marketplace, gestionar pedidos, pagos y envíos.</li>
              <li>Enviarte notificaciones relacionadas con tu cuenta, compras y verificaciones.</li>
              <li>Atender peticiones, quejas, reclamos y sugerencias (PQRS).</li>
              <li>Mejorar la experiencia de usuario, la seguridad y la calidad de nuestros servicios.</li>
              <li>Cumplir obligaciones legales, contables y tributarias.</li>
              <li>Prevenir fraudes y proteger la seguridad de la plataforma y de nuestros usuarios.</li>
            </ul>
          </Section>

          <Section icon={<LockClosedIcon className="w-6 h-6" />} title="4. Autorización y base legal">
            <p>
              Al marcar la casilla de aceptación al crear tu cuenta, otorgas tu
              consentimiento previo, expreso e informado para que Lubix trate tus
              datos personales conforme a esta política. Este tratamiento se
              realiza en cumplimiento de la Ley 1581 de 2012, el Decreto 1377 de
              2013 y demás normas colombianas sobre protección de datos
              personales.
            </p>
            <p>
              Puedes retirar tu autorización en cualquier momento, sin que ello
              afecte la licitud del tratamiento realizado previamente.
            </p>
          </Section>

          <Section icon={<ShieldCheckIcon className="w-6 h-6" />} title="5. Conservación y seguridad de la información">
            <p>
              Conservamos tus datos personales durante el tiempo necesario para
              cumplir las finalidades descritas y las obligaciones legales
              aplicables. Implementamos medidas técnicas, administrativas y de
              seguridad razonables para proteger la información contra acceso no
              autorizado, pérdida, alteración o uso indebido.
            </p>
            <p>
              El acceso a tus datos está restringido al personal autorizado que
              lo requiere para el desarrollo de sus funciones.
            </p>
          </Section>

          <Section
            id="pagos"
            icon={<CreditCardIcon className="w-6 h-6" />}
            title="6. Pagos y pasarela de pagos"
          >
            <p>
              Para procesar los pagos de tus compras, Lubix utiliza una pasarela de
              pagos aliada y entidades financieras autorizadas. Los datos de pago
              (número de tarjeta, fecha de expiración, CVV, nombre del titular y
              banco en el caso de PSE) son capturados y procesados directamente por
              la pasarela de pagos bajo sus propias políticas de privacidad y
              estándares de seguridad, como el estándar PCI DSS.
            </p>
            <p>
              Lubix <strong style={{ color: "var(--color-text)" }}>no almacena</strong> el
              número completo de tu tarjeta, el CVV ni las credenciales de tu banco
              en sus servidores. Únicamente conservamos la información necesaria
              para gestionar el pedido, como el método de pago utilizado, el banco,
              los últimos cuatro dígitos de la tarjeta y el estado de la transacción.
            </p>
            <p>
              Al seleccionar un método de pago y confirmar la compra, autorizas la
              transmisión de los datos estrictamente necesarios a la pasarela de
              pagos y a la entidad financiera correspondiente, con la única
              finalidad de validar y procesar la transacción. Las pasarelas y bancos
              pueden aplicar sus propias políticas de tratamiento de datos, que te
              recomendamos consultar.
            </p>
            <p>
              Puedes consultar las condiciones de seguridad y tratamiento de datos de
              la pasarela de pagos habilitada para tu compra en la pantalla de pago
              de Lubix.
            </p>
          </Section>

          <Section icon={<UserIcon className="w-6 h-6" />} title="7. Tus derechos como titular">
            <p>Como titular de los datos personales tienes derecho a:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Conocer, actualizar y rectificar tus datos personales.</li>
              <li>Solicitar prueba de la autorización otorgada.</li>
              <li>Ser informado sobre el uso que se ha dado a tus datos.</li>
              <li>Presentar quejas ante la Superintendencia de Industria y Comercio (SIC).</li>
              <li>Revocar la autorización y/o solicitar la supresión de tus datos cuando sea procedente.</li>
              <li>Acceder de forma gratuita a tus datos personales.</li>
            </ul>
            <p>
              Para ejercer tus derechos puedes enviar una solicitud a
              <strong style={{ color: "var(--color-text)" }}> privacidad@lubix.com</strong> o
              radicarla a través de la sección
              <strong style={{ color: "var(--color-text)" }}> PQRS</strong> de la plataforma.
            </p>
          </Section>

          <Section icon={<EnvelopeIcon className="w-6 h-6" />} title="8. Transferencia y transmisión de datos">
            <p>
              Lubix no vende ni comercializa tus datos personales. Podemos
              compartir información con proveedores de servicios tecnológicos,
              pasarelas de pago y transportadoras que resulten necesarios para la
              operación del marketplace, bajo acuerdos de confidencialidad y
              protección de datos. También podremos entregar información cuando
              exista una obligación legal o requerimiento de autoridad competente.
            </p>
          </Section>

          <Section icon={<DocumentTextIcon className="w-6 h-6" />} title="9. Uso de cookies">
            <p>
              Utilizamos cookies y tecnologías similares para recordar tus
              preferencias, mantener tu sesión activa, analizar el uso de la
              plataforma y mejorar nuestros servicios. Puedes configurar tu
              navegador para rechazar o eliminar cookies; sin embargo, algunas
              funcionalidades podrían dejar de estar disponibles.
            </p>
          </Section>

          <Section icon={<ShieldCheckIcon className="w-6 h-6" />} title="10. Cambios en esta política">
            <p>
              Podemos actualizar esta política en cualquier momento. Las
              modificaciones serán publicadas en esta misma página y entrarán en
              vigencia desde su publicación. Te recomendamos revisarla
              periódicamente.
            </p>
          </Section>

          <Section icon={<EnvelopeIcon className="w-6 h-6" />} title="11. Contacto">
            <p>
              Si tienes dudas, consultas o reclamos sobre el tratamiento de tus
              datos personales, contáctanos:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Correo electrónico: privacidad@lubix.com</li>
              <li>Sección PQRS: disponible dentro de la plataforma Lubix.</li>
              <li>País: Colombia.</li>
            </ul>
          </Section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
