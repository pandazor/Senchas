use fs2::FileExt;
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
};

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn disk_conflict_and_recovery() {
        let temp = tempfile::tempdir().unwrap();
        let p = temp.path().join("Éléonore avec espaces");
        let key = "01234567-abcd-efab-0123-123456789012";
        let working = p.join(key).join("actuel.sillage");
        mirror(&p, key, b"premier", Some(10), &[]).unwrap();
        mirror(&p, key, b"second", Some(15), &[]).unwrap();
        assert_eq!(
            fs::read(working.parent().unwrap().join("10.sillage")).unwrap(),
            b"premier"
        );
        fs::write(&working, b"editeur externe").unwrap();
        assert!(mirror(&p, key, b"autre", None, &[10]).is_err());
        assert_eq!(fs::read(working).unwrap(), b"editeur externe");
        assert!(mirror(&p, "../hors-projet", b"autre", None, &[]).is_err());
    }
    #[test]
    fn failed_write_leaves_previous_intact() {
        let temp = tempfile::tempdir().unwrap();
        let p = temp.path().join("roman.sillage");
        atomic(&p, b"texte").unwrap();
        let result = replace(&p, |f| {
            f.write_all(b"partiel")?;
            Err(io::Error::other("disque plein"))
        });
        assert!(result.is_err());
        assert_eq!(fs::read(p).unwrap(), b"texte");
    }
}
fn replace(p: &Path, writer: impl FnOnce(&mut fs::File) -> io::Result<()>) -> io::Result<()> {
    let parent = p
        .parent()
        .ok_or_else(|| io::Error::other("Chemin inconnu"))?;
    let mut tmp = tempfile::NamedTempFile::new_in(parent)?;
    writer(tmp.as_file_mut())?;
    tmp.as_file_mut().sync_all()?;
    tmp.persist(p).map_err(|e| e.error)?;
    #[cfg(unix)]
    fs::File::open(parent)?.sync_all()?;
    Ok(())
}
pub fn atomic(p: &Path, bytes: &[u8]) -> io::Result<()> {
    replace(p, |f| f.write_all(bytes))
}
pub fn current(root: &Path, key: &str) -> io::Result<PathBuf> {
    if key.len() != 36 || !key.bytes().all(|c| c.is_ascii_hexdigit() || c == b'-') {
        return Err(io::Error::other("Identifiant invalide"));
    }
    let folder = root.join(key);
    if folder.is_symlink() {
        return Err(io::Error::other("Lien symbolique refusé"));
    }
    Ok(folder)
}
pub fn mirror(
    root: &Path,
    key: &str,
    bytes: &[u8],
    at: Option<u64>,
    obsolete: &[u64],
) -> io::Result<()> {
    let folder = current(root, key)?;
    fs::create_dir_all(&folder)?;
    let lock = fs::OpenOptions::new()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(folder.join(".verrou"))?;
    FileExt::try_lock_exclusive(&lock)
        .map_err(|_| io::Error::other("Le projet est utilisé dans une autre fenêtre."))?;
    let file = folder.join("actuel.sillage");
    let stamp = folder.join(".etat");
    if file.try_exists()? {
        let expected = fs::read_to_string(&stamp).unwrap_or_default();
        let hash = format!("{:x}", Sha256::digest(fs::read(&file)?));
        if hash != expected {
            return Err(io::Error::other("La copie sur disque a été modifiée. Conservez les deux versions puis importez votre choix."));
        }
    }
    if let Some(t) = at {
        let point = folder.join(format!("{t}.sillage"));
        if !point.try_exists()? {
            atomic(&point, bytes)?;
        }
    }
    atomic(&file, bytes)?;
    atomic(&stamp, format!("{:x}", Sha256::digest(bytes)).as_bytes())?;
    for t in obsolete {
        if Some(*t) != at {
            let _ = fs::remove_file(folder.join(format!("{t}.sillage")));
        }
    }
    Ok(())
}
