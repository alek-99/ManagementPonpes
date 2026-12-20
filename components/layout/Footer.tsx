export default function Footer() {
  return (
    <footer className="app-footer">

      <div className="float-end d-none d-sm-inline">
        Sistem Informasi Pondok Pesantren
      </div>

      <strong>
        Copyright &copy; {new Date().getFullYear()}{" "}
        <span className="text-success">
          Ponpes Management
        </span>
      </strong>

      <span className="ms-1">
        All rights reserved.
      </span>

    </footer>
  );
}